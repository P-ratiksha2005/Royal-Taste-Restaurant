

require("dotenv").config();

const express = require("express");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const session = require("express-session");

const app = express();
const PORT = 3000;

// ENV CHECK
if (
    !process.env.ADMIN_USERNAME ||
    !process.env.ADMIN_PASSWORD_HASH ||
    !process.env.SESSION_SECRET
) {
    throw new Error("Missing settings in .env file");
}

// MIDDLEWARE
app.use(express.json());

app.use(session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        sameSite: "strict",
        secure: false,
        maxAge: 1000 * 60 * 60
    }
}));

// // MONGODB CONNECTION
mongoose.connect(process.env.MONGODB_URI)
    .then(() => console.log("MongoDB Atlas Connected Successfully!"))
    .catch(error => console.log("MongoDB Error:", error));


// ===============================
// SCHEMAS
// ===============================

// ORDER SCHEMA
const orderSchema = new mongoose.Schema({
    customerName: String,
    customerId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Customer",
        default: null
    },
    phone: String,
    items: Array,
    total: Number,
    status: {
        type: String,
        default: "Pending"
    },
    orderDate: {
        type: Date,
        default: Date.now
    }
});

const Order = mongoose.model("Order", orderSchema);


// REVIEW SCHEMA
const reviewSchema = new mongoose.Schema({
    customerName: {
        type: String,
        required: true
    },
    rating: {
        type: Number,
        required: true,
        min: 1,
        max: 5
    },
    comment: {
        type: String,
        required: true
    },
    reviewDate: {
        type: Date,
        default: Date.now
    }
});

const Review = mongoose.model("Review", reviewSchema);


// MENU SCHEMA
const menuSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true
    },
    description: String,
    price: {
        type: Number,
        required: true
    },
    image: String,
    category: String
});

const Menu = mongoose.model("Menu", menuSchema);


// CUSTOMER SCHEMA
const customerSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true
    },
    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true
    },
    phone: {
        type: String,
        required: true
    },
    passwordHash: {
        type: String,
        required: true
    }
});

const Customer = mongoose.model("Customer", customerSchema);


// ===============================
// AUTHENTICATION MIDDLEWARE
// ===============================

function requireAdmin(req, res, next) {
    if (req.session && req.session.admin === true) {
        return next();
    }

    return res.status(401).json({
        message: "Please Login First"
    });
}


// ===============================
// CUSTOMER REGISTER
// ===============================

app.post("/api/customer/register", async (req, res) => {
    try {
        const { name, email, phone, password } = req.body;

        if (
            typeof name !== "string" ||
            typeof email !== "string" ||
            typeof phone !== "string" ||
            typeof password !== "string" ||
            !name.trim() ||
            !email.trim() ||
            !phone.trim() ||
            password.length < 8
        ) {
            return res.status(400).json({
                message: "Enter valid details. Password must be at least 8 characters."
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        const existingCustomer = await Customer.findOne({
            email: normalizedEmail
        });

        if (existingCustomer) {
            return res.status(409).json({
                message: "Email already registered. Please Login."
            });
        }

        const passwordHash = await bcrypt.hash(password, 12);

        const customer = new Customer({
            name: name.trim(),
            email: normalizedEmail,
            phone: phone.trim(),
            passwordHash
        });

        await customer.save();

        res.status(201).json({
            message: "Registration Successful! Please Login."
        });

    } catch (error) {
        console.error("Registration Error:", error);

        res.status(500).json({
            message: "Registration Failed"
        });
    }
});


// ===============================
// CUSTOMER LOGIN
// ===============================

app.post("/api/customer/login", async (req, res) => {
    try {
        const { email, password } = req.body;

        if (
            typeof email !== "string" ||
            typeof password !== "string"
        ) {
            return res.status(400).json({
                message: "Please enter email and password"
            });
        }

        const customer = await Customer.findOne({
            email: email.trim().toLowerCase()
        });

        if (!customer) {
            return res.status(401).json({
                message: "Invalid email or password"
            });
        }

        const validPassword = await bcrypt.compare(
            password,
            customer.passwordHash
        );

        if (!validPassword) {
            return res.status(401).json({
                message: "Invalid email or password"
            });
        }

        req.session.customerId = customer._id.toString();

        res.json({
            message: "Customer Login Successful!",
            customer: {
                name: customer.name,
                email: customer.email
            }
        });

    } catch (error) {
        console.error("Customer Login Error:", error);

        res.status(500).json({
            message: "Customer Login Failed"
        });
    }
});


// ===============================
// CHECK CUSTOMER SESSION
// ===============================

app.get("/api/customer/me", async (req, res) => {
    try {
        if (!req.session.customerId) {
            return res.status(401).json({
                loggedIn: false
            });
        }

        const customer = await Customer.findById(
            req.session.customerId
        ).select("name email phone");

        if (!customer) {
            req.session.customerId = null;

            return res.status(401).json({
                loggedIn: false
            });
        }

        res.json({
            loggedIn: true,
            customer
        });

    } catch (error) {
        console.error("Customer Session Error:", error);

        res.status(500).json({
            message: "Unable to check customer session"
        });
    }
});


// ===============================
// CUSTOMER LOGOUT
// ===============================

app.post("/api/customer/logout", (req, res) => {
    req.session.customerId = null;

    res.json({
        message: "Customer Logged Out Successfully"
    });
});


// ===============================
// UPDATE CUSTOMER PROFILE
// AND CHANGE PASSWORD
// ===============================

app.put("/api/customer/profile", async (req, res) => {
    try {
        if (!req.session.customerId) {
            return res.status(401).json({
                message: "Please Login First"
            });
        }

        const {
            name,
            phone,
            currentPassword,
            newPassword
        } = req.body;

        const customer = await Customer.findById(
            req.session.customerId
        );

        if (!customer) {
            return res.status(404).json({
                message: "Customer Not Found"
            });
        }

        if (
            typeof name !== "string" ||
            !name.trim() ||
            typeof phone !== "string" ||
            !phone.trim()
        ) {
            return res.status(400).json({
                message: "Enter valid name and mobile number"
            });
        }

        // Verify current password before changing password
        if (newPassword) {
            if (
                typeof currentPassword !== "string" ||
                typeof newPassword !== "string" ||
                newPassword.length < 8
            ) {
                return res.status(400).json({
                    message: "New password must be at least 8 characters"
                });
            }

            const valid = await bcrypt.compare(
                currentPassword,
                customer.passwordHash
            );

            if (!valid) {
                return res.status(401).json({
                    message: "Current password is incorrect"
                });
            }

            customer.passwordHash = await bcrypt.hash(
                newPassword,
                12
            );
        }

        customer.name = name.trim();
        customer.phone = phone.trim();

        await customer.save();

        res.json({
            message: "Profile Updated Successfully!"
        });

    } catch (error) {
        console.error("Profile Update Error:", error);

        res.status(500).json({
            message: "Profile Update Failed"
        });
    }
});


// ===============================
// CUSTOMER ORDERS
// ===============================

app.get("/api/customer/orders", async (req, res) => {
    try {
        if (!req.session.customerId) {
            return res.status(401).json({
                message: "Please Login First"
            });
        }

        const orders = await Order.find({
            customerId: req.session.customerId
        }).sort({ orderDate: -1 });

        res.json(orders);

    } catch (error) {
        console.error("Customer Orders Error:", error);

        res.status(500).json({
            message: "Unable to fetch customer orders"
        });
    }
});


// ===============================
// ADMIN LOGIN
// ===============================

app.post("/api/admin/login", async (req, res) => {
    try {
        const { username, password } = req.body;

        if (
            username !== process.env.ADMIN_USERNAME ||
            typeof password !== "string"
        ) {
            return res.status(401).json({
                message: "Invalid username or password"
            });
        }

        const validPassword = await bcrypt.compare(
            password,
            process.env.ADMIN_PASSWORD_HASH
        );

        if (!validPassword) {
            return res.status(401).json({
                message: "Invalid username or password"
            });
        }

        req.session.admin = true;

        res.json({
            message: "Login Successful!"
        });

    } catch (error) {
        console.error("Admin Login Error:", error);

        res.status(500).json({
            message: "Login Failed"
        });
    }
});


// ADMIN SESSION
app.get("/api/admin/me", requireAdmin, (req, res) => {
    res.json({
        loggedIn: true
    });
});


// ADMIN LOGOUT
app.post("/api/admin/logout", (req, res) => {
    if (!req.session) {
        return res.json({
            message: "Logged Out Successfully"
        });
    }

    req.session.destroy((error) => {
        res.clearCookie("connect.sid");

        if (error) {
            return res.status(500).json({
                message: "Logout Failed"
            });
        }

        res.json({
            message: "Logged Out Successfully"
        });
    });
});

// PROTECT ADMIN DASHBOARD
app.get("/admin.html", (req, res) => {
    if (!req.session || req.session.admin !== true) {
        return res.redirect("/login.html");
    }

    res.sendFile(__dirname + "/admin.html");
});


// ===============================
// PLACE ORDER
// ===============================

app.post("/api/orders", async (req, res) => {
    try {
        const newOrder = new Order({
            ...req.body,
            customerId: req.session.customerId || null
        });

        await newOrder.save();

        res.status(201).json({
            message: "Order Saved Successfully!",
            order: newOrder
        });

    } catch (error) {
        console.error("Order Error:", error);

        res.status(500).json({
            message: "Order Saving Failed"
        });
    }
});


// ADMIN GET ORDERS
app.get("/api/orders", requireAdmin, async (req, res) => {
    try {
        const orders = await Order.find().sort({
            orderDate: -1
        });

        res.json(orders);

    } catch (error) {
        res.status(500).json({
            message: "Unable to fetch orders"
        });
    }
});


// UPDATE ORDER STATUS
app.patch("/api/orders/:id", requireAdmin, async (req, res) => {
    try {
        if (!["Pending", "Completed"].includes(req.body.status)) {
            return res.status(400).json({
                message: "Invalid Status"
            });
        }

        const order = await Order.findByIdAndUpdate(
            req.params.id,
            { status: req.body.status },
            { new: true }
        );

        if (!order) {
            return res.status(404).json({
                message: "Order Not Found"
            });
        }

        res.json({
            message: "Order Status Updated!",
            order
        });

    } catch (error) {
        res.status(500).json({
            message: "Status Update Failed"
        });
    }
});


// DELETE ORDER
app.delete("/api/orders/:id", requireAdmin, async (req, res) => {
    try {
        const order = await Order.findByIdAndDelete(req.params.id);

        if (!order) {
            return res.status(404).json({
                message: "Order Not Found"
            });
        }

        res.json({
            message: "Order Deleted Successfully!"
        });

    } catch (error) {
        res.status(500).json({
            message: "Delete Failed"
        });
    }
});


// ===============================
// REVIEWS
// ===============================

app.post("/api/reviews", async (req, res) => {
    try {
        const { customerName, rating, comment } = req.body;

        if (
            typeof customerName !== "string" ||
            !customerName.trim() ||
            !Number.isInteger(rating) ||
            rating < 1 ||
            rating > 5 ||
            typeof comment !== "string" ||
            !comment.trim()
        ) {
            return res.status(400).json({
                message: "Please enter valid review details"
            });
        }

        const newReview = new Review({
            customerName: customerName.trim(),
            rating,
            comment: comment.trim()
        });

        await newReview.save();

        res.status(201).json({
            message: "Review Saved Successfully!"
        });

    } catch (error) {
        console.error("Review Error:", error);

        res.status(500).json({
            message: "Review Saving Failed"
        });
    }
});


// GET REVIEWS
app.get("/api/reviews", async (req, res) => {
    try {
        const reviews = await Review.find().sort({
            reviewDate: -1
        });

        res.json(reviews);

    } catch (error) {
        res.status(500).json({
            message: "Unable to fetch reviews"
        });
    }
});


// DELETE REVIEW
app.delete("/api/reviews/:id", requireAdmin, async (req, res) => {
    try {
        const review = await Review.findByIdAndDelete(req.params.id);

        if (!review) {
            return res.status(404).json({
                message: "Review not found"
            });
        }

        res.json({
            message: "Review deleted successfully"
        });

    } catch (error) {
        res.status(500).json({
            message: "Unable to delete review"
        });
    }
});


// ===============================
// MENU MANAGEMENT
// ===============================

// GET MENU
app.get("/api/menu", async (req, res) => {
    try {
        const menu = await Menu.find();
        res.json(menu);

    } catch (error) {
        console.error("MENU LOAD ERROR:", error);

        res.status(500).json({
            message: "Unable to load menu",
            error: error.message
        });
    }
});


// ADD MENU
app.post("/api/menu", requireAdmin, async (req, res) => {
    try {
        const newItem = new Menu(req.body);

        await newItem.save();

        res.status(201).json({
            message: "Menu item added successfully",
            item: newItem
        });

    } catch (error) {
        res.status(500).json({
            message: "Unable to add menu item"
        });
    }
});


// UPDATE MENU
app.put("/api/menu/:id", requireAdmin, async (req, res) => {
    try {
        const item = await Menu.findByIdAndUpdate(
            req.params.id,
            req.body,
            { new: true, runValidators: true }
        );

        if (!item) {
            return res.status(404).json({
                message: "Menu item not found"
            });
        }

        res.json(item);

    } catch (error) {
        res.status(500).json({
            message: "Unable to update menu item"
        });
    }
});


// DELETE MENU
app.delete("/api/menu/:id", requireAdmin, async (req, res) => {
    try {
        const item = await Menu.findByIdAndDelete(req.params.id);

        if (!item) {
            return res.status(404).json({
                message: "Menu item not found"
            });
        }

        res.json({
            message: "Menu item deleted successfully"
        });

    } catch (error) {
        res.status(500).json({
            message: "Unable to delete menu item"
        });
    }
});


// ===============================
// TEST API
// ===============================

app.get("/api", (req, res) => {
    res.json({
        message: "Welcome to Royal Taste Backend!",
        database: "Royal Taste"
    });
});


// WEBSITE FILES
app.use(express.static(__dirname, {
    index: "index.html"
}));


// START SERVER
app.listen(PORT, () => {
    console.log(
        `Royal Taste Server running at http://localhost:${PORT}`
    );
});
