const employeeRows = document.querySelector("#employeeRows");
const emptyState = document.querySelector("#emptyState");
const searchInput = document.querySelector("#searchInput");
const departmentFilter = document.querySelector("#departmentFilter");
const statusFilter = document.querySelector("#statusFilter");
const employeeDialog = document.querySelector("#employeeDialog");
const employeeForm = document.querySelector("#employeeForm");
const toast = document.querySelector("#toast");
let employees = [];
let loadingFailed = false;
let toastTimer;

async function apiRequest(path = "", options = {}) {
    let response;
    try {
        response = await fetch(`/api/employees${path}`, {
            ...options,
            headers: {
                ...(options.body ? { "Content-Type": "application/json" } : {}),
                ...options.headers
            },
            ...(options.body ? { body: JSON.stringify(options.body) } : {})
        });
    } catch (error) {
        throw new Error("Can't reach the Lab7 backend. Make sure it's running on localhost.");
    }

    const responseText = await response.text();
    let result = null;
    if (responseText) {
        try {
            result = JSON.parse(responseText);
        } catch {
            throw new Error("The backend returned an invalid response.");
        }
    }
    if (!response.ok) {
        throw new Error(result?.message || `Request failed (${response.status}).`);
    }
    return result;
}

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, (character) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}

function initials(name) {
    return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0] || "").join("").toUpperCase();
}

function avatarColor(name) {
    const colors = [
        ["#f1eaff", "#755ac2"], ["#e6f4f2", "#398d81"], ["#fff0e7", "#c77c4a"],
        ["#e9f0ff", "#5377bd"], ["#fff2dc", "#bd8b37"], ["#fce9f0", "#b9567c"]
    ];
    const hash = [...name].reduce((total, character) => total + character.charCodeAt(0), 0);
    return colors[hash % colors.length];
}

function formatDate(dateString) {
    const date = new Date(`${dateString}T00:00:00`);
    if (Number.isNaN(date.getTime())) return "—";
    return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(date);
}

function localDateInputValue(date = new Date()) {
    const offset = date.getTimezoneOffset() * 60_000;
    return new Date(date.getTime() - offset).toISOString().slice(0, 10);
}

function getFilteredEmployees() {
    const query = searchInput.value.trim().toLowerCase();
    const department = departmentFilter.value;
    const status = statusFilter.value;

    return employees.filter((employee) => {
        const searchable = `${employee.name} ${employee.email} ${employee.role} ${employee.department}`.toLowerCase();
        return (!query || searchable.includes(query)) &&
            (!department || employee.department === department) &&
            (!status || employee.status === status);
    }).sort((first, second) => first.name.localeCompare(second.name));
}

function renderEmployees() {
    const filtered = getFilteredEmployees();
    employeeRows.innerHTML = filtered.map((employee) => {
        const [background, foreground] = avatarColor(employee.name);
        const statusClass = employee.status === "Active" ? "status-active" :
            employee.status === "On Leave" ? "status-leave" : "status-inactive";
        return `
            <tr>
                <td>
                    <div class="employee-cell">
                        <span class="employee-avatar" style="background:${background};color:${foreground}">${escapeHTML(initials(employee.name))}</span>
                        <span class="employee-details">
                            <strong>${escapeHTML(employee.name)}</strong>
                            <span>${escapeHTML(employee.email)}</span>
                        </span>
                    </div>
                </td>
                <td class="department-name">${escapeHTML(employee.department)}</td>
                <td>${escapeHTML(employee.role)}</td>
                <td><span class="status ${statusClass}">${escapeHTML(employee.status)}</span></td>
                <td>${escapeHTML(formatDate(employee.joined))}</td>
                <td>
                    <div class="row-actions">
                        <button class="row-action" type="button" data-action="edit" data-id="${escapeHTML(employee.id)}" aria-label="Edit ${escapeHTML(employee.name)}">Edit</button>
                        <button class="row-action delete" type="button" data-action="delete" data-id="${escapeHTML(employee.id)}" aria-label="Delete ${escapeHTML(employee.name)}">Delete</button>
                    </div>
                </td>
            </tr>`;
    }).join("");

    emptyState.hidden = filtered.length > 0;
    document.querySelector("#emptyStateMessage").textContent = loadingFailed
        ? "Could not load employee records. Check that the Lab7 backend is running."
        : "Try changing your search or filters, or add a new employee.";
    document.querySelector("#resultsLabel").textContent =
        `Showing ${filtered.length} of ${employees.length} ${employees.length === 1 ? "employee" : "employees"}`;
    updateSummary();
    updateDepartmentOptions();
}

function updateSummary() {
    document.querySelector("#totalEmployees").textContent = employees.length;
    document.querySelector("#activeEmployees").textContent =
        employees.filter((employee) => employee.status === "Active").length;
    document.querySelector("#leaveEmployees").textContent =
        employees.filter((employee) => employee.status === "On Leave").length;
    document.querySelector("#departmentCount").textContent =
        new Set(employees.map((employee) => employee.department)).size;
}

function updateDepartmentOptions() {
    const selected = departmentFilter.value;
    const departments = [...new Set(employees.map((employee) => employee.department))]
        .sort((first, second) => first.localeCompare(second));
    departmentFilter.innerHTML = '<option value="">All departments</option>' +
        departments.map((department) =>
            `<option value="${escapeHTML(department)}">${escapeHTML(department)}</option>`
        ).join("");
    if (departments.includes(selected)) departmentFilter.value = selected;
}

function showToast(message) {
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 2800);
}

function openEmployeeDialog(employee) {
    employeeForm.reset();
    document.querySelector("#formError").hidden = true;
    document.querySelector("#employeeId").value = employee?.id || "";
    document.querySelector("#dialogTitle").textContent = employee ? "Edit employee" : "Add employee";
    document.querySelector("#saveEmployeeButton").textContent = employee ? "Save changes" : "Save employee";

    if (employee) {
        document.querySelector("#employeeName").value = employee.name;
        document.querySelector("#employeeEmail").value = employee.email;
        document.querySelector("#employeeDepartment").value = employee.department;
        document.querySelector("#employeeRole").value = employee.role;
        document.querySelector("#employeeStatus").value = employee.status;
        document.querySelector("#employeeJoined").value = employee.joined;
    } else {
        document.querySelector("#employeeStatus").value = "Active";
        document.querySelector("#employeeJoined").value = localDateInputValue();
    }
    employeeDialog.showModal();
    document.querySelector("#employeeName").focus();
}

async function handleEmployeeSubmit(event) {
    event.preventDefault();
    const id = document.querySelector("#employeeId").value;
    const employee = {
        name: document.querySelector("#employeeName").value.trim(),
        email: document.querySelector("#employeeEmail").value.trim(),
        department: document.querySelector("#employeeDepartment").value.trim(),
        role: document.querySelector("#employeeRole").value.trim(),
        status: document.querySelector("#employeeStatus").value,
        joined: document.querySelector("#employeeJoined").value
    };
    const formError = document.querySelector("#formError");
    const duplicateEmail = employees.some((existing) =>
        existing.email.toLowerCase() === employee.email.toLowerCase() && existing.id !== id
    );

    if (duplicateEmail) {
        formError.textContent = "An employee with this email address already exists.";
        formError.hidden = false;
        document.querySelector("#employeeEmail").focus();
        return;
    }

    const saveButton = document.querySelector("#saveEmployeeButton");
    saveButton.disabled = true;
    try {
        const savedEmployee = await apiRequest(
            id ? `/${encodeURIComponent(id)}` : "",
            { method: id ? "PUT" : "POST", body: employee }
        );
        employees = id
            ? employees.map((existing) => existing.id === id ? savedEmployee : existing)
            : [...employees, savedEmployee];
        employeeDialog.close();
        renderEmployees();
        showToast(id ? "Employee details updated." : "Employee added to the team.");
    } catch (error) {
        formError.textContent = error.message;
        formError.hidden = false;
    } finally {
        saveButton.disabled = false;
    }
}

async function deleteEmployee(id) {
    const employee = employees.find((item) => item.id === id);
    if (!employee || !window.confirm(`Remove ${employee.name} from the team directory?`)) return;

    try {
        await apiRequest(`/${encodeURIComponent(id)}`, { method: "DELETE" });
        employees = employees.filter((item) => item.id !== id);
        renderEmployees();
        showToast("Employee removed.");
    } catch (error) {
        showToast(error.message);
        return;
    }
}

function exportEmployees() {
    if (employees.length === 0) {
        showToast("There are no employees to export.");
        return;
    }

    const columns = ["Name", "Email", "Department", "Role", "Status", "Joined"];
    const rows = employees.map(({ name, email, department, role, status, joined }) =>
        [name, email, department, role, status, joined]
    );
    const csv = [columns, ...rows]
        .map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(","))
        .join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "peopledesk-employees.csv";
    link.click();
    URL.revokeObjectURL(url);
    showToast("Employee list exported as CSV.");
}

document.querySelector("#todayLabel").textContent =
    new Intl.DateTimeFormat("en", { weekday: "short", month: "short", day: "numeric", year: "numeric" }).format(new Date());
document.querySelector("#addEmployeeButton").addEventListener("click", () => openEmployeeDialog(null));
document.querySelector("#closeDialogButton").addEventListener("click", () => employeeDialog.close());
document.querySelector("#cancelDialogButton").addEventListener("click", () => employeeDialog.close());
document.querySelector("#exportButton").addEventListener("click", exportEmployees);
employeeForm.addEventListener("submit", handleEmployeeSubmit);
searchInput.addEventListener("input", renderEmployees);
departmentFilter.addEventListener("change", renderEmployees);
statusFilter.addEventListener("change", renderEmployees);
employeeRows.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    const employee = employees.find((item) => item.id === button.dataset.id);
    if (button.dataset.action === "edit" && employee) openEmployeeDialog(employee);
    if (button.dataset.action === "delete") deleteEmployee(button.dataset.id);
});
employeeDialog.addEventListener("click", (event) => {
    if (event.target === employeeDialog) employeeDialog.close();
});

async function loadEmployees() {
    try {
        const result = await apiRequest();
        if (!Array.isArray(result)) {
            throw new Error("The backend returned invalid employee data.");
        }
        employees = result;
        loadingFailed = false;
        renderEmployees();
    } catch (error) {
        console.error("Could not load employees:", error);
        loadingFailed = true;
        renderEmployees();
        showToast(error.message);
    }
}

loadEmployees();
