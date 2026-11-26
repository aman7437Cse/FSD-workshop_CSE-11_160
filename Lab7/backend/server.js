import { randomUUID } from "node:crypto";
import { readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";

const currentDirectory = path.dirname(fileURLToPath(import.meta.url));
const dataFile = path.join(currentDirectory, "data", "employees.json");
const frontendDirectory = path.resolve(currentDirectory, "../frontend");
const port = Number(process.env.PORT) || 3001;
const allowedStatuses = new Set(["Active", "On Leave", "Inactive"]);
const app = express();

app.use(express.json({ limit: "20kb" }));

function readEmployees() {
    return JSON.parse(readFileSync(dataFile, "utf8"));
}

function writeEmployees(employees) {
    const temporaryFile = `${dataFile}.${process.pid}.tmp`;
    writeFileSync(temporaryFile, `${JSON.stringify(employees, null, 2)}\n`, "utf8");
    renameSync(temporaryFile, dataFile);
}

function validateEmployee(body) {
    if (!body || typeof body !== "object" || Array.isArray(body)) {
        return "Employee details must be sent as a JSON object.";
    }

    const fields = ["name", "email", "department", "role", "status", "joined"];
    for (const field of fields) {
        if (typeof body[field] !== "string" || body[field].trim() === "") {
            return `${field} is required.`;
        }
    }

    if (body.name.trim().length > 80) return "Name must be 80 characters or fewer.";
    if (body.email.trim().length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim())) {
        return "Enter a valid email address.";
    }
    if (body.department.trim().length > 50) return "Department must be 50 characters or fewer.";
    if (body.role.trim().length > 60) return "Job title must be 60 characters or fewer.";
    if (!allowedStatuses.has(body.status)) return "Choose a valid employee status.";

    const date = body.joined.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        Number.isNaN(Date.parse(`${date}T00:00:00.000Z`)) ||
        new Date(`${date}T00:00:00.000Z`).toISOString().slice(0, 10) !== date) {
        return "Enter a valid start date.";
    }

    return null;
}

function normalizedEmployee(body, id) {
    return {
        id,
        name: body.name.trim(),
        email: body.email.trim(),
        department: body.department.trim(),
        role: body.role.trim(),
        status: body.status,
        joined: body.joined.trim()
    };
}

function findEmailConflict(employees, email, excludedId) {
    return employees.some((employee) =>
        employee.email.toLowerCase() === email.toLowerCase() && employee.id !== excludedId
    );
}

app.get("/api/health", (request, response) => {
    response.json({ status: "ok", service: "Lab7 HR Management API" });
});

app.get("/api/employees", (request, response) => {
    response.json(readEmployees());
});

app.get("/api/employees/:id", (request, response) => {
    const employee = readEmployees().find((item) => item.id === request.params.id);
    if (!employee) {
        response.status(404).json({ message: "Employee not found." });
        return;
    }
    response.json(employee);
});

app.post("/api/employees", (request, response) => {
    const validationError = validateEmployee(request.body);
    if (validationError) {
        response.status(400).json({ message: validationError });
        return;
    }

    const employees = readEmployees();
    const employee = normalizedEmployee(request.body, randomUUID());
    if (findEmailConflict(employees, employee.email)) {
        response.status(409).json({ message: "An employee with this email address already exists." });
        return;
    }

    employees.push(employee);
    writeEmployees(employees);
    response.status(201).json(employee);
});

app.put("/api/employees/:id", (request, response) => {
    const validationError = validateEmployee(request.body);
    if (validationError) {
        response.status(400).json({ message: validationError });
        return;
    }

    const employees = readEmployees();
    const index = employees.findIndex((item) => item.id === request.params.id);
    if (index === -1) {
        response.status(404).json({ message: "Employee not found." });
        return;
    }

    const employee = normalizedEmployee(request.body, request.params.id);
    if (findEmailConflict(employees, employee.email, employee.id)) {
        response.status(409).json({ message: "An employee with this email address already exists." });
        return;
    }

    employees[index] = employee;
    writeEmployees(employees);
    response.json(employee);
});

app.delete("/api/employees/:id", (request, response) => {
    const employees = readEmployees();
    const remainingEmployees = employees.filter((item) => item.id !== request.params.id);
    if (remainingEmployees.length === employees.length) {
        response.status(404).json({ message: "Employee not found." });
        return;
    }

    writeEmployees(remainingEmployees);
    response.status(204).end();
});

app.use("/api", (request, response) => {
    response.status(404).json({ message: "API route not found." });
});

app.use(express.static(frontendDirectory));

app.use((error, request, response, next) => {
    console.error("Request failed:", error);
    if (response.headersSent) {
        next(error);
        return;
    }
    const status = Number.isInteger(error.status) && error.status >= 400 && error.status < 600
        ? error.status
        : 500;
    response.status(status).json({
        message: status === 400 ? "Invalid request body." : "An internal server error occurred."
    });
});

app.listen(port, "127.0.0.1", () => {
    console.log(`Lab7 HR dashboard is running at http://localhost:${port}`);
});
