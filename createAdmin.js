
require("dotenv").config();
const bcrypt = require("bcryptjs");

async function createAdmin() {
    const password = "Royal@12345";

    const hashedPassword = await bcrypt.hash(password, 12);

    console.log("Admin Username:", process.env.ADMIN_USERNAME);
    console.log("Admin Hashed Password:", hashedPassword);
}

createAdmin();
