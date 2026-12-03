import test from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";

process.env.JWT_SECRET = process.env.JWT_SECRET || "test-secret";
process.env.DATABASE_URL =
    process.env.DATABASE_URL || "mongodb://localhost:27017/achan-test";

const { default: authService } = await import(
    "../src/modules/auth/auth.service.js"
);
const { default: authRepository } = await import(
    "../src/modules/auth/auth.repository.js"
);
const { hashRefreshToken } = await import(
    "../src/utils/refreshToken.js"
);
const { hashPassword } = await import(
    "../src/utils/password.js"
);
const { default: authController } = await import(
    "../src/modules/auth/auth.controller.js"
);
const { REFRESH_TOKEN_TTL_SECONDS } = await import(
    "../src/utils/refreshToken.js"
);

const stubRepository = (t, stubs) => {
    const originals = {};

    for (const [key, value] of Object.entries(stubs)) {
        originals[key] = authRepository[key];
        authRepository[key] = value;
    }

    t.after(() => {
        for (const [key, value] of Object.entries(originals)) {
            authRepository[key] = value;
        }
    });
};

const user = {
    id: "a".repeat(24),
    name: "Học sinh",
    email: "hocsinh@example.com",
    role: "STUDENT",
    credentialVersion: null,
    isDelete: false,
};

const expectsInvalidSession = async (promise) => {
    await assert.rejects(promise, (error) => {
        assert.equal(error.statusCode, 401);
        assert.equal(error.code, "AUTH_SESSION_INVALID");
        return true;
    });
};

const createRecord = (overrides = {}) => ({
    id: "refresh-1",
    userId: user.id,
    tokenHash: hashRefreshToken("token-cu"),
    credentialVersion: null,
    expiresAt: new Date(Date.now() + 60 * 1000),
    revokedAt: null,
    user,
    ...overrides,
});

test("login: cấp access token và chỉ lưu hash của refresh token", async (t) => {
    const created = [];
    const deletedUsers = [];
    const password = await hashPassword("matkhau123");

    stubRepository(t, {
        findUserByEmail: async () => ({ ...user, password }),
        deleteRefreshTokensForUser: async (userId) => {
            deletedUsers.push(userId);
        },
        createRefreshToken: async (data) => {
            created.push(data);
            return { id: "refresh-new", ...data };
        },
    });

    const result = await authService.login({
        email: user.email,
        password: "matkhau123",
    });

    assert.equal(result.user.password, undefined);
    assert.equal(result.user.credentialVersion, undefined);

    const decoded = jwt.verify(result.accessToken, process.env.JWT_SECRET);
    assert.equal(decoded.id, user.id);
    assert.equal(decoded.role, "STUDENT");
    assert.equal(result.expiresIn, 15 * 60);
    assert.equal(decoded.exp - decoded.iat, 15 * 60);

    assert.equal(created.length, 1);
    assert.deepEqual(deletedUsers, [user.id]);
    assert.equal(created[0].userId, user.id);
    assert.equal(created[0].tokenHash, hashRefreshToken(result.refreshToken));
    assert.notEqual(created[0].tokenHash, result.refreshToken);
    assert.ok(created[0].expiresAt > new Date());
});

test("refresh: xoay vòng token cũ và cấp cặp token mới", async (t) => {
    const rotated = [];

    stubRepository(t, {
        findRefreshToken: async (tokenHash) =>
            tokenHash === hashRefreshToken("token-cu")
                ? createRecord()
                : null,
        rotateRefreshToken: async (id, data) => {
            rotated.push({ id, data });
            return { id, ...data };
        },
    });

    const result = await authService.refresh("token-cu");

    assert.equal(rotated.length, 1);
    assert.equal(rotated[0].id, "refresh-1");
    assert.equal(result.user.id, user.id);
    assert.notEqual(result.refreshToken, "token-cu");
    assert.equal(
        rotated[0].data.tokenHash,
        hashRefreshToken(result.refreshToken),
    );
});

test("refresh: token không tồn tại thì trả 401", async (t) => {
    stubRepository(t, {
        findRefreshToken: async () => null,
    });

    await expectsInvalidSession(authService.refresh("token-la"));
});

test("refresh: bản ghi cũ còn cờ thu hồi thì bị xoá", async (t) => {
    const deleted = [];

    stubRepository(t, {
        findRefreshToken: async () =>
            createRecord({ revokedAt: new Date() }),
        deleteRefreshTokenByHash: async (tokenHash) => {
            deleted.push(tokenHash);
        },
    });

    await expectsInvalidSession(authService.refresh("token-cu"));
    assert.deepEqual(deleted, [hashRefreshToken("token-cu")]);
});

test("refresh: token hết hạn thì xoá và trả 401", async (t) => {
    const deleted = [];

    stubRepository(t, {
        findRefreshToken: async () =>
            createRecord({ expiresAt: new Date(Date.now() - 1000) }),
        deleteRefreshTokenByHash: async (tokenHash) => {
            deleted.push(tokenHash);
        },
    });

    await expectsInvalidSession(authService.refresh("token-cu"));
    assert.deepEqual(deleted, [hashRefreshToken("token-cu")]);
});

test("refresh: mật khẩu đã đổi thì từ chối phiên cũ", async (t) => {
    const deleted = [];

    stubRepository(t, {
        findRefreshToken: async () =>
            createRecord({
                credentialVersion: "version-cu",
                user: { ...user, credentialVersion: "version-moi" },
            }),
        deleteRefreshTokenByHash: async (tokenHash) => {
            deleted.push(tokenHash);
        },
    });

    await expectsInvalidSession(authService.refresh("token-cu"));
    assert.deepEqual(deleted, [hashRefreshToken("token-cu")]);
});

test("refresh: thiếu token trong cookie thì trả 401", async () => {
    await expectsInvalidSession(authService.refresh(null));
});

test("logout: xoá đúng phiên đang dùng", async (t) => {
    const deleted = [];

    stubRepository(t, {
        deleteRefreshTokenByHash: async (tokenHash) => {
            deleted.push(tokenHash);
        },
    });

    await authService.logout("token-cu");

    assert.deepEqual(deleted, [hashRefreshToken("token-cu")]);
});

test("logout: không có cookie thì không làm gì", async (t) => {
    let deletes = 0;

    stubRepository(t, {
        deleteRefreshTokenByHash: async () => {
            deletes += 1;
        },
    });

    await authService.logout(null);

    assert.equal(deletes, 0);
});

const stubService = (t, stubs) => {
    const originals = {};

    for (const [key, value] of Object.entries(stubs)) {
        originals[key] = authService[key];
        authService[key] = value;
    }

    t.after(() => {
        for (const [key, value] of Object.entries(originals)) {
            authService[key] = value;
        }
    });
};

const makeResponse = () => {
    const res = {
        cookies: [],
        clearedCookies: [],
        statusCode: null,
        body: null,
    };

    res.cookie = (name, value, options) => {
        res.cookies.push({ name, value, options });
    };
    res.clearCookie = (name, options) => {
        res.clearedCookies.push({ name, options });
    };
    res.status = (statusCode) => {
        res.statusCode = statusCode;
        return res;
    };
    res.json = (body) => {
        res.body = body;
        return res;
    };

    return res;
};

const runController = async (handler, req, res) => {
    let failure = null;

    await handler(req, res, (error) => {
        failure = error;
    });

    return failure;
};

test("login controller: đặt refresh token vào cookie httpOnly, không trả về body", async (t) => {
    stubService(t, {
        login: async () => ({
            user: { id: user.id, name: user.name },
            accessToken: "access-token",
            expiresIn: 900,
            refreshToken: "refresh-raw",
            refreshExpiresIn: REFRESH_TOKEN_TTL_SECONDS,
        }),
    });

    const req = {
        body: { email: user.email, password: "matkhau123" },
        secure: false,
    };
    const res = makeResponse();
    const error = await runController(authController.login, req, res);

    assert.equal(error, null);
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.data.accessToken, "access-token");
    assert.equal(res.body.data.refreshToken, undefined);

    assert.equal(res.cookies.length, 1);
    assert.equal(res.cookies[0].name, "refresh_token");
    assert.equal(res.cookies[0].value, "refresh-raw");
    assert.equal(res.cookies[0].options.httpOnly, true);
    assert.equal(res.cookies[0].options.path, "/api/auth");
    assert.equal(
        res.cookies[0].options.maxAge,
        REFRESH_TOKEN_TTL_SECONDS * 1000
    );
});

test("refresh controller: đọc token từ cookie và đặt token xoay vòng", async (t) => {
    let receivedToken = null;

    stubService(t, {
        refresh: async (token) => {
            receivedToken = token;
            return {
                user: { id: user.id },
                accessToken: "access-moi",
                expiresIn: 900,
                refreshToken: "refresh-moi",
                refreshExpiresIn: REFRESH_TOKEN_TTL_SECONDS,
            };
        },
    });

    const req = {
        headers: { cookie: "khac=1; refresh_token=refresh-cu" },
        secure: true,
    };
    const res = makeResponse();
    const error = await runController(authController.refresh, req, res);

    assert.equal(error, null);
    assert.equal(receivedToken, "refresh-cu");
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.data.accessToken, "access-moi");
    assert.equal(res.body.data.refreshToken, undefined);
    assert.equal(res.cookies[0].value, "refresh-moi");
    assert.equal(res.cookies[0].options.secure, true);
});

test("refresh controller: lỗi phiên hết hạn được chuyển cho error handler", async (t) => {
    const failure = Object.assign(new Error("hết hạn"), {
        statusCode: 401,
    });

    stubService(t, {
        refresh: async () => {
            throw failure;
        },
    });

    const res = makeResponse();
    const error = await runController(
        authController.refresh,
        { headers: {}, secure: false },
        res
    );

    assert.equal(error, failure);
    assert.equal(res.cookies.length, 0);
});

test("logout controller: thu hồi token và xoá cookie", async (t) => {
    let receivedToken = null;

    stubService(t, {
        logout: async (token) => {
            receivedToken = token;
        },
    });

    const req = {
        headers: { cookie: "refresh_token=refresh-cu" },
        secure: false,
    };
    const res = makeResponse();
    const error = await runController(authController.logout, req, res);

    assert.equal(error, null);
    assert.equal(receivedToken, "refresh-cu");
    assert.equal(res.statusCode, 200);
    assert.equal(res.clearedCookies.length, 1);
    assert.equal(res.clearedCookies[0].name, "refresh_token");
    assert.equal(res.clearedCookies[0].options.path, "/api/auth");
});
