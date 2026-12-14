const TEST_DATABASE = "stylishoes_test";
if (process.env.DB_DATABASE && process.env.DB_DATABASE !== TEST_DATABASE) {
  throw new Error(`Tests only run against DB_DATABASE=${TEST_DATABASE}`);
}

process.env.DB_DATABASE = TEST_DATABASE;
process.env.JWT_SECRET = "stylishoes-test-secret-not-for-production";
