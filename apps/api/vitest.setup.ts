process.env.NODE_ENV ??= "test";
process.env.DATABASE_URL ??= "postgresql://nepchat:nepchat@localhost:5433/nepchat_test";
process.env.JWT_SECRET ??= "test-jwt-secret-at-least-32-characters-long";
process.env.LOG_LEVEL ??= "silent";
