process.env.NODE_ENV ??= "test";
process.env.DATABASE_URL ??= "postgresql://nepchat:nepchat@localhost:5433/nepchat_test";
process.env.JWT_SECRET ??= "test-jwt-secret-at-least-32-characters-long";
process.env.HASH_SECRET ??= "test-phone-hash-secret-at-least-32-chars";
process.env.PHONE_ENCRYPTION_KEY ??= Buffer.alloc(32, 7).toString("base64");
process.env.GUEST_COOKIE_SECRET ??= "test-guest-cookie-secret-at-least-32-chars";
process.env.LOG_LEVEL ??= "silent";
