import { test } from "node:test";
import assert from "node:assert/strict";
import { agentMail } from "../server/mail.ts";

const message = { to: "user@example.test", subject: "ApplyFlow", text: "Test" };
test("AgentMail requires both server settings", () => {
  assert.equal(agentMail(undefined, "app@example.test"), undefined);
  assert.equal(agentMail("key", "  "), undefined);
  assert.equal(agentMail("key", "../inboxes"), undefined);
});

test("AgentMail sends only the recovery message from the configured inbox", async () => {
  const send = agentMail("test-only", "app@example.test", async (url, init) => {
    assert.equal(
      String(url),
      "https://api.agentmail.to/v0/inboxes/app%40example.test/messages/send",
    );
    assert.equal(init?.method, "POST");
    assert.equal(init?.redirect, "error");
    assert.equal(
      new Headers(init?.headers).get("authorization"),
      "Bearer test-only",
    );
    assert.deepEqual(JSON.parse(String(init?.body)), message);
    return Response.json({ message_id: "sent" });
  });
  assert.ok(send);
  await send(message);
});

test("A provider error cannot be mistaken for successful delivery", async () => {
  const send = agentMail(
    "test-only",
    "app@example.test",
    async () => new Response("private response", { status: 403 }),
  );
  assert.ok(send);
  await assert.rejects(send(message), {
    message: "Mail provider rejected the request",
  });
});
