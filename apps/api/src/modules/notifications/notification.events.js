const clients = new Map();

const writeEvent = (res, event, data) => {
    if (res.writableEnded) {
        return false;
    }

    try {
        res.write(`event: ${event}\n`);
        res.write(`data: ${JSON.stringify(data)}\n\n`);

        return true;
    } catch {
        return false;
    }
};

const addClient = (userId, res) => {
    const userClients = clients.get(userId) || new Set();

    userClients.add(res);
    clients.set(userId, userClients);

    return () => {
        userClients.delete(res);

        if (userClients.size === 0 && clients.get(userId) === userClients) {
            clients.delete(userId);
        }
    };
};

const emitEvent = (userId, event, data) => {
    const userClients = clients.get(userId);

    if (!userClients) {
        return;
    }

    for (const res of userClients) {
        if (!writeEvent(res, event, data)) {
            userClients.delete(res);
            res.end();
        }
    }

    if (userClients.size === 0) {
        clients.delete(userId);
    }
};

const emitNotification = (userId, notification) =>
    emitEvent(userId, "notification", { notification });
const emitEnrollmentRequestChanged = (userId, request) =>
    emitEvent(userId, "enrollment-request-changed", {
        requestId: request.id,
        status: request.status,
    });

const disconnectNotificationClients = () => {
    const responses = [...clients.values()].flatMap((set) => [...set]);
    clients.clear();
    for (const res of responses) {
        try { res.end(); } catch { /* Already closed. */ }
    }
};

export { addClient, emitNotification, emitEnrollmentRequestChanged, disconnectNotificationClients };
