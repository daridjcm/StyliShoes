import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import jwt from "jsonwebtoken";
import { query, run, closeDatabasePool } from "../server/database";
import {
  cancelPurchase,
  completePurchase,
  createPurchase,
  getPendingPurchases,
  getPurchaseById,
  getLatestPurchaseId,
  updatePurchaseStatus,
} from "../server/controllers/purchase.controller.js";
import { safely } from "../server/lib/http.js";
import { pickImage } from "../server/services/image.service.js";

type TestUser = { id: number; admin: boolean };

const secret = process.env.JWT_SECRET!;
let customer: TestUser;
let otherCustomer: TestUser;
let admin: TestUser;
let productId: number;

function request(path: string, user: TestUser, body?: unknown): Request {
  const headers = new Headers({
    cookie: `session=${jwt.sign({ id: user.id, v: 0 }, secret, { algorithm: "HS256" })}`,
  });
  if (body !== undefined) headers.set("content-type", "application/json");
  return new Request(`http://localhost${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

function patchRequest(path: string, user: TestUser, body?: unknown): Request {
  const headers = new Headers({
    cookie: `session=${jwt.sign({ id: user.id, v: 0 }, secret, { algorithm: "HS256" })}`,
  });
  if (body !== undefined) headers.set("content-type", "application/json");
  return new Request(`http://localhost${path}`, {
    method: "PATCH",
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function createOrder(user: TestUser, size: string, quantity: number) {
  const response = await safely("test create purchase", () =>
    createPurchase(request("/api/purchases", user, {
      items: [{ id_product: productId, size, quantity }],
    })),
  );
  return { response, body: await response.json() };
}

async function stockFor(size: string): Promise<number> {
  const rows = await query<{ stock: number | string }>(
    "SELECT stock FROM product_sizes WHERE id_product = ? AND size = ?",
    [productId, size],
  );
  return Number(rows[0]?.stock);
}

async function insertUser(email: string, adminRole: boolean): Promise<TestUser> {
  const result = await run(
    `INSERT INTO users (email, name, lastname, username, password, admin)
     VALUES (?, 'Test', 'User', ?, 'not-used-by-session-tests', ?)`,
    [email, email, adminRole ? 1 : 0],
  );
  return { id: result.insertId, admin: adminRole };
}

beforeAll(async () => {
  const rows = await query<{ database_name: string }>("SELECT DATABASE() AS database_name");
  if (rows[0]?.database_name !== "stylishoes_test") {
    throw new Error("Integration tests must use the stylishoes_test database");
  }
});

beforeEach(async () => {
  await run("DELETE FROM purchase_details");
  await run("DELETE FROM purchases");
  await run("DELETE FROM audit_log");
  await run("DELETE FROM product_sizes");
  await run("DELETE FROM products");
  await run("DELETE FROM users");

  customer = await insertUser("customer@test.invalid", false);
  otherCustomer = await insertUser("other@test.invalid", false);
  admin = await insertUser("admin@test.invalid", true);

  const categories = await query<{ id_category: number }>(
    "SELECT id_category FROM categories WHERE name = ?",
    ["men"],
  );
  const product = await run(
    "INSERT INTO products (id_category, name, description, price) VALUES (?, ?, ?, ?)",
    [categories[0].id_category, "Test shoe", "Integration test product", "25.00"],
  );
  productId = product.insertId;
  await run(
    "INSERT INTO product_sizes (id_product, size, stock) VALUES (?, ?, ?), (?, ?, ?)",
    [productId, "38", 4, productId, "39", 1],
  );
});

afterAll(async () => {
  await closeDatabasePool();
});

describe("image uploads", () => {
  test("rejects deceptive names and fake image content", async () => {
    await expect(pickImage(new File(["<script>"], "photo.php.png", { type: "image/png" }))).rejects.toBeInstanceOf(Error);
    await expect(pickImage(new File(["fake"], "photo.png.php", { type: "image/png" }))).rejects.toBeInstanceOf(Error);

    const pngSignature = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ]);
    await expect(pickImage(new File([pngSignature], "photo.png", { type: "image/png" }))).rejects.toBeInstanceOf(Error);
  });
});

describe("purchase endpoints", () => {
  test("returns the latest purchase only for the authenticated customer", async () => {
    const own = await createOrder(customer, "38", 1);
    await createOrder(otherCustomer, "38", 1);

    const ownResponse = await safely("test own latest purchase", () =>
      getLatestPurchaseId(request("/api/purchases/latest", customer)),
    );
    expect(ownResponse.status).toBe(200);
    expect(Number((await ownResponse.json()).id_purchase)).toBe(Number(own.body.id_purchase));

    const otherResponse = await safely("test other latest purchase", () =>
      getLatestPurchaseId(request("/api/purchases/latest", otherCustomer)),
    );
    expect(otherResponse.status).toBe(200);
  });

  test("rejects unknown or array purchase bodies", async () => {
    const unknown = await safely("test unknown purchase fields", () =>
      createPurchase(request("/api/purchases", customer, {
        items: [{ id_product: productId, size: "38", quantity: 1 }],
        total: 0.01,
      })),
    );
    expect(unknown.status).toBe(400);

    const array = await safely("test array purchase body", () =>
      createPurchase(request("/api/purchases", customer, [
        { id_product: productId, size: "38", quantity: 1 },
      ])),
    );
    expect(array.status).toBe(400);
  });

  test("creates a pending order and reserves the selected size", async () => {
    const { response, body } = await createOrder(customer, "38", 2);

    expect(response.status).toBe(201);
    expect(Number(await stockFor("38"))).toBe(2);
    const details = await query<{ size: string; quantity: number }>(
      "SELECT size, quantity FROM purchase_details WHERE id_purchase = ?",
      [body.id_purchase],
    );
    expect(details).toEqual([{ size: "38", quantity: 2 }]);
  });

  test("returns 409 and leaves inventory and orders unchanged when stock is insufficient", async () => {
    const { response } = await createOrder(customer, "39", 2);

    expect(response.status).toBe(409);
    expect(await stockFor("39")).toBe(1);
    const purchases = await query<{ count: number }>("SELECT COUNT(*) AS count FROM purchases");
    expect(Number(purchases[0].count)).toBe(0);
  });

  test("returns stock on cancellation and decline only once", async () => {
    const canceled = await createOrder(customer, "38", 2);
    const canceledId = Number(canceled.body.id_purchase);
    const cancelResponse = await safely("test cancel purchase", () =>
      cancelPurchase(request(`/api/purchases/${canceledId}`, customer), new URL("http://localhost"), String(canceledId)),
    );

    expect(cancelResponse.status).toBe(200);
    expect(await stockFor("38")).toBe(4);
    const repeatedCancel = await safely("test repeat cancellation", () =>
      cancelPurchase(request(`/api/purchases/${canceledId}`, customer), new URL("http://localhost"), String(canceledId)),
    );
    expect(repeatedCancel.status).toBe(409);
    expect(await stockFor("38")).toBe(4);

    const declined = await createOrder(customer, "38", 1);
    const declinedId = Number(declined.body.id_purchase);
    const declineResponse = await safely("test decline purchase", () =>
      updatePurchaseStatus(
        request(`/api/admin/purchases/${declinedId}`, admin, { status: "declined" }),
        new URL("http://localhost"),
        String(declinedId),
      ),
    );

    expect(declineResponse.status).toBe(200);
    expect(await stockFor("38")).toBe(4);
    const repeatedDecline = await safely("test repeat decline", () =>
      updatePurchaseStatus(
        request(`/api/admin/purchases/${declinedId}`, admin, { status: "declined" }),
        new URL("http://localhost"),
        String(declinedId),
      ),
    );
    expect(repeatedDecline.status).toBe(409);
    expect(await stockFor("38")).toBe(4);
  });

  test("denies customer access to pending administrator orders", async () => {
    const response = await safely("test admin permission", () =>
      getPendingPurchases(request("/api/admin/purchases", customer), new URL("http://localhost")),
    );

    expect(response.status).toBe(403);
  });

  test("hides another customer's purchase", async () => {
    const { response: createResponse, body } = await createOrder(customer, "38", 1);
    expect(createResponse.status).toBe(201);

    const response = await safely("test foreign purchase access", () =>
      getPurchaseById(
        request(`/api/purchases/${body.id_purchase}`, otherCustomer),
        new URL("http://localhost"),
        String(body.id_purchase),
      ),
    );

    expect(response.status).toBe(404);
  });

  test("lets the customer confirm receipt of an accepted order", async () => {
    const { body } = await createOrder(customer, "38", 1);
    const id = Number(body.id_purchase);
    await updatePurchaseStatus(
      request(`/api/admin/purchases/${id}`, admin, { status: "accepted" }),
      new URL("http://localhost"),
      String(id),
    );

    const response = await safely("test complete purchase", () =>
      completePurchase(
        patchRequest(`/api/purchases/${id}/complete`, customer, { status: "completed" }),
        new URL("http://localhost"),
        String(id),
      ),
    );
    expect(response.status).toBe(200);
    const result = await response.json();
    expect(result.purchase.status).toBe("completed");
    expect(result.purchase.id_purchase).toBe(id);
    expect(Number(await stockFor("38"))).toBe(3);

    const rows = await query<{ status: string }>("SELECT status FROM purchases WHERE id_purchase = ?", [id]);
    expect(rows[0].status).toBe("completed");

    const repeated = await safely("test repeat completion", () =>
      completePurchase(
        patchRequest(`/api/purchases/${id}/complete`, customer, { status: "completed" }),
        new URL("http://localhost"),
        String(id),
      ),
    );
    expect(repeated.status).toBe(409);
  });

  test("rejects invalid completion attempts", async () => {
    const pending = await createOrder(customer, "38", 1);
    const pendingId = Number(pending.body.id_purchase);
    const pendingResponse = await safely("test complete pending purchase", () =>
      completePurchase(
        patchRequest(`/api/purchases/${pendingId}/complete`, customer, { status: "completed" }),
        new URL("http://localhost"),
        String(pendingId),
      ),
    );
    expect(pendingResponse.status).toBe(409);

    const accepted = await createOrder(customer, "38", 1);
    const acceptedId = Number(accepted.body.id_purchase);
    await updatePurchaseStatus(
      request(`/api/admin/purchases/${acceptedId}`, admin, { status: "accepted" }),
      new URL("http://localhost"),
      String(acceptedId),
    );

    const foreignResponse = await safely("test complete another customer's purchase", () =>
      completePurchase(
        patchRequest(`/api/purchases/${acceptedId}/complete`, otherCustomer, { status: "completed" }),
        new URL("http://localhost"),
        String(acceptedId),
      ),
    );
    expect(foreignResponse.status).toBe(404);

    const invalidBody = await safely("test complete with invalid status", () =>
      completePurchase(
        patchRequest(`/api/purchases/${acceptedId}/complete`, customer, { status: "cancelled" }),
        new URL("http://localhost"),
        String(acceptedId),
      ),
    );
    expect(invalidBody.status).toBe(400);

    const missing = await safely("test complete missing purchase", () =>
      completePurchase(
        patchRequest("/api/purchases/999999/complete", customer, { status: "completed" }),
        new URL("http://localhost"),
        "999999",
      ),
    );
    expect(missing.status).toBe(404);
  });
});
