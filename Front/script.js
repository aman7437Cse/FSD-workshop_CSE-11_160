const form = document.getElementById("signupForm");

const nameInput = document.getElementById("name");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const confirmPasswordInput =
    document.getElementById("confirmPassword");

const message = document.getElementById("message");

const togglePassword =
    document.getElementById("togglePassword");


// Show / Hide password
togglePassword.addEventListener("click", function () {

    if (passwordInput.type === "password") {

        passwordInput.type = "text";
        togglePassword.innerText = "Hide";

    } else {

        passwordInput.type = "password";
        togglePassword.innerText = "Show";

    }

});


// Form submit
form.addEventListener("submit", function (event) {

    event.preventDefault();

    const name = nameInput.value.trim();
    const email = emailInput.value.trim();
    const password = passwordInput.value;
    const confirmPassword = confirmPasswordInput.value;


    // Empty fields
    if (
        name === "" ||
        email === "" ||
        password === "" ||
        confirmPassword === ""
    ) {

        message.innerText = "Please fill all fields.";
        message.style.color = "red";

        return;
    }


    // Password length
    if (password.length < 6) {

        message.innerText =
            "Password must be at least 6 characters.";

        message.style.color = "red";

        return;
    }


    // Password matching
    if (password !== confirmPassword) {

        message.innerText =
            "Passwords do not match.";

        message.style.color = "red";

        return;
    }


    // Success
    message.innerText =
        "Account created successfully!";

    message.style.color = "green";

});