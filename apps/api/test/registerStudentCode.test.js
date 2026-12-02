import test from "node:test";
import assert from "node:assert/strict";

process.env.JWT_SECRET = process.env.JWT_SECRET || "test-secret";
process.env.DATABASE_URL =
    process.env.DATABASE_URL || "mongodb://localhost:27017/achan-test";

const { default: authService } = await import(
    "../src/modules/auth/auth.service.js"
);
const { default: authRepository } = await import(
    "../src/modules/auth/auth.repository.js"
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

const duplicateCodeError = () =>
    Object.assign(new Error("duplicate key"), { code: "P2002" });

test("register: thử lại mã học sinh kế tiếp khi hai lượt đăng ký trùng mã", async (t) => {
    const created = [];
    let counts = 0;
    let collided = false;

    stubRepository(t, {
        findUserByEmail: async () => null,
        countStudents: async () => {
            counts += 1;
            return counts === 1 ? 10 : 11;
        },
        createUser: async (data) => {
            created.push(data);

            if (!collided) {
                collided = true;
                throw duplicateCodeError();
            }

            return { id: "user-new", ...data, credentialVersion: null };
        },
    });

    const user = await authService.register({
        name: "Học sinh mới",
        email: "hocsinh@example.com",
        password: "matkhau123",
    });

    assert.equal(created.length, 2);
    assert.equal(created[0].studentCode, "HS0011");
    assert.equal(created[1].studentCode, "HS0012");
    assert.equal(user.studentCode, "HS0012");
    assert.equal(user.password, undefined);
    assert.equal(user.credentialVersion, undefined);
});

test("register: trùng mã do email đã được đăng ký đồng thời thì trả 409", async (t) => {
    let lookups = 0;

    stubRepository(t, {
        findUserByEmail: async () => (lookups++ === 0 ? null : { id: "existing" }),
        countStudents: async () => 5,
        createUser: async () => {
            throw duplicateCodeError();
        },
    });

    await assert.rejects(
        () =>
            authService.register({
                name: "Học sinh",
                email: "trung@example.com",
                password: "matkhau123",
            }),
        (error) =>
            error.statusCode === 409 && /Email đã được sử dụng/.test(error.message)
    );
});

test("register: lỗi không phải trùng khoá thì trả nguyên lỗi", async (t) => {
    const failure = Object.assign(new Error("mất kết nối"), { code: "P1001" });

    stubRepository(t, {
        findUserByEmail: async () => null,
        countStudents: async () => 3,
        createUser: async () => {
            throw failure;
        },
    });

    await assert.rejects(
        () =>
            authService.register({
                name: "Học sinh",
                email: "loi@example.com",
                password: "matkhau123",
            }),
        (error) => error === failure
    );
});
