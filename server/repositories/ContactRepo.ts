import { run } from "../database";

export interface ContactMessageInput {
  fullname: string;
  country: string;
  email: string;
  message: string;
  ip: string;
}

export const ContactRepository = {
  async create(contact: ContactMessageInput): Promise<void> {
    await run(
      `INSERT INTO contact_messages (fullname, country, email, message, ip)
       VALUES (?, ?, ?, ?, ?)`,
      [contact.fullname, contact.country, contact.email, contact.message, contact.ip.slice(0, 45)],
    );
  },
};
