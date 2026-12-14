import crypto from "node:crypto";

const LIMITS = { name: 60, text: 600, maxBody: 4000, publicLimit: 100 };
const json = (statusCode, body) => ({
  statusCode,
  headers: { "content-type": "application/json", "cache-control": "no-store" },
  body: JSON.stringify(body),
});

const clean = (v) =>
  String(v ?? "")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

function sameSecret(a, b) {
  const ha = crypto.createHash("sha256").update(String(a)).digest();
  const hb = crypto.createHash("sha256").update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

export function validate(input) {
  const name = clean(input.name).replace(/\n/g, " ");
  const text = clean(input.text);
  const rating = Number(input.rating);
  if (name.length < 1 || name.length > LIMITS.name) return { error: `Please enter your name (up to ${LIMITS.name} characters).` };
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { error: "Please choose a star rating from 1 to 5." };
  if (text.length < 3 || text.length > LIMITS.text) return { error: `Please write a comment (3 to ${LIMITS.text} characters).` };
  if (/https?:\/\/|www\.|\.(com|co\.za|net|org)\b/i.test(text + " " + name)) return { error: "Please leave out web links." };
  return { name, text, rating };
}

async function dynamoDb(table) {
  const { DynamoDBClient } = await import("@aws-sdk/client-dynamodb");
  const { DynamoDBDocumentClient, PutCommand, QueryCommand, UpdateCommand, DeleteCommand } = await import("@aws-sdk/lib-dynamodb");
  const doc = DynamoDBDocumentClient.from(new DynamoDBClient({}));
  return {
    put: (item) => doc.send(new PutCommand({ TableName: table, Item: item })),
    byStatus: async (status, limit) => {
      const r = await doc.send(new QueryCommand({
        TableName: table, IndexName: "byStatus",
        KeyConditionExpression: "#s = :s", ExpressionAttributeNames: { "#s": "status" },
        ExpressionAttributeValues: { ":s": status }, ScanIndexForward: false, Limit: limit,
      }));
      return r.Items ?? [];
    },
    approve: async (id) => {
      try {
        await doc.send(new UpdateCommand({
          TableName: table, Key: { id }, UpdateExpression: "SET #s = :a",
          ConditionExpression: "attribute_exists(id)", ExpressionAttributeNames: { "#s": "status" },
          ExpressionAttributeValues: { ":a": "APPROVED" },
        }));
        return true;
      } catch (e) {
        if (e.name === "ConditionalCheckFailedException") return false;
        throw e;
      }
    },
    remove: (id) => doc.send(new DeleteCommand({ TableName: table, Key: { id } })),
  };
}

export function createHandler({ db, now = () => new Date(), newId = () => crypto.randomUUID(), adminKey = process.env.ADMIN_KEY } = {}) {
  let dbp = db ? Promise.resolve(db) : null;
  const getDb = () => (dbp ??= dynamoDb(process.env.TABLE_NAME));

  return async (event) => {
    try {
      const method = event.requestContext?.http?.method;
      const path = (event.rawPath || "").replace(/\/+$/, "");
      const store = await getDb();

      if (method === "GET" && path === "/comments") {
        const items = await store.byStatus("APPROVED", LIMITS.publicLimit);
        const comments = items.map(({ name, rating, text, createdAt }) => ({ name, rating, text, createdAt }));
        const count = comments.length;
        const average = count ? Math.round((comments.reduce((a, c) => a + c.rating, 0) / count) * 10) / 10 : 0;
        return json(200, { comments, count, average });
      }

      if (method === "POST" && path === "/comments") {
        const raw = event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString() : event.body || "";
        if (raw.length > LIMITS.maxBody) return json(413, { error: "That message is too long." });
        let input;
        try { input = JSON.parse(raw); } catch { return json(400, { error: "Invalid request." }); }
        if (!input || typeof input !== "object") return json(400, { error: "Invalid request." });
        if (clean(input.website)) return json(201, { ok: true }); // honeypot: pretend success
        const v = validate(input);
        if (v.error) return json(400, { error: v.error });
        await store.put({ id: newId(), name: v.name, rating: v.rating, text: v.text, createdAt: now().toISOString(), status: "PENDING" });
        return json(201, { ok: true });
      }

      if (path.startsWith("/admin/")) {
        const key = event.headers?.["x-admin-key"];
        if (!adminKey || !key || !sameSecret(key, adminKey)) return json(401, { error: "Not allowed." });

        if (method === "GET" && path === "/admin/comments") {
          const status = event.queryStringParameters?.status === "APPROVED" ? "APPROVED" : "PENDING";
          return json(200, { status, comments: await store.byStatus(status, 200) });
        }
        const m = path.match(/^\/admin\/comments\/([A-Za-z0-9-]{8,64})(\/approve)?$/);
        if (m && method === "POST" && m[2]) {
          return (await store.approve(m[1])) ? json(200, { ok: true }) : json(404, { error: "Comment not found." });
        }
        if (m && method === "DELETE" && !m[2]) {
          await store.remove(m[1]);
          return json(200, { ok: true });
        }
      }
      return json(404, { error: "Not found." });
    } catch (err) {
      console.error(err);
      return json(500, { error: "Something went wrong. Please try again." });
    }
  };
}

export const handler = createHandler();
