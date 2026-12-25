
console.log("ROYAL TASTE SCRIPT LOADED");

// WHATSAPP NUMBER
const WHATSAPP_NUMBER = "917262971391";

// DIRECT FOOD ORDER
function orderWhatsApp(foodName, price) {
    const message =
        "👑 ROYAL TASTE RESTAURANT\n\n" +
        "Hello! I want to place an order.\n\n" +
        "🍽️ Food: " + foodName + "\n" +
        "💰 Price: ₹" + price + "\n\n" +
        "Please confirm my order.\nThank you!";

    const url = "https://wa.me/" + WHATSAPP_NUMBER +
        "?text=" + encodeURIComponent(message);

    window.open(url, "_blank");
}

// CONTACT WHATSAPP
function contactWhatsApp() {
    const message =
        "Hello Royal Taste! I want to know more about your restaurant.";

    const url = "https://wa.me/" + WHATSAPP_NUMBER +
        "?text=" + encodeURIComponent(message);

    window.open(url, "_blank");
}

// CART
let cart = [];

function addToCart(name, price) {
    const existingItem = cart.find(item => item.name === name);

    if (existingItem) {
        existingItem.quantity++;
    } else {
        cart.push({
            name: name,
            price: price,
            quantity: 1
        });
    }

    displayCart();
}

function displayCart() {
    const cartItems = document.getElementById("cartItems");
    const totalElement = document.getElementById("total");

    if (!cartItems || !totalElement) return;

    cartItems.innerHTML = "";
    let total = 0;

    cart.forEach((item, index) => {
        total += item.price * item.quantity;

        cartItems.innerHTML += `
            <div>
                <h3>${item.name}</h3>
                <p>Price: ₹${item.price}</p>
                <p>Quantity: ${item.quantity}</p>
                <button onclick="changeQuantity(${index}, -1)">-</button>
                <button onclick="changeQuantity(${index}, 1)">+</button>
                <button onclick="removeItem(${index})">Remove</button>
            </div>
        `;
    });

    if (cart.length === 0) {
        cartItems.textContent = "Your cart is empty.";
    }

    totalElement.textContent = total;
}

function changeQuantity(index, amount) {
    if (!cart[index]) return;

    cart[index].quantity += amount;

    if (cart[index].quantity <= 0) {
        cart.splice(index, 1);
    }

    displayCart();
}

function removeItem(index) {
    cart.splice(index, 1);
    displayCart();
}

// CHECKOUT AND WHATSAPP ORDER
async function checkoutWhatsApp() {
    if (cart.length === 0) {
        alert("Please add items to your cart!");
        return;
    }

    const customerName = prompt("Enter your name:");
    if (!customerName) return;

    const phone = prompt("Enter your mobile number:");
    if (!phone) return;

    const whatsappTab = window.open("about:blank", "_blank");

    let total = 0;

    cart.forEach(item => {
        total += item.price * item.quantity;
    });

    const orderData = {
        customerName,
        phone,
        items: cart,
        total
    };

    try {
        const response = await fetch("/api/orders", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(orderData)
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || "Order failed");
        }

        let message = "👑 ROYAL TASTE RESTAURANT\n\n";
        message += "Customer: " + customerName + "\n";
        message += "Phone: " + phone + "\n\n";

        cart.forEach(item => {
            message += item.name + " x " + item.quantity +
                " = Rs. " + (item.price * item.quantity) + "\n";
        });

        message += "\nTotal Bill: Rs. " + total;
        message += "\n\nPlease confirm my order. Thank you!";

        const url = "https://wa.me/" + WHATSAPP_NUMBER +
            "?text=" + encodeURIComponent(message);

        if (whatsappTab) {
            whatsappTab.location.href = url;
        } else {
            window.location.href = url;
        }

        alert("Your order has been saved successfully!");

        cart = [];
        displayCart();

    } catch (error) {
        if (whatsappTab) whatsappTab.close();
        alert("Order Error: " + error.message);
    }
}

// SUBMIT CUSTOMER REVIEW
const reviewForm = document.getElementById("reviewForm");

if (reviewForm) {
    reviewForm.addEventListener("submit", async function(e) {
        e.preventDefault();

        const customerName =
            document.getElementById("reviewName").value.trim();

        const rating =
            Number(document.getElementById("reviewRating").value);

        const comment =
            document.getElementById("reviewComment").value.trim();

        if (!customerName || !rating || !comment) {
            alert("Please fill all review details!");
            return;
        }

        try {
            const response = await fetch("/api/reviews", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    customerName,
                    rating,
                    comment
                })
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Review failed");
            }

            alert("Thank You! Your Review Submitted Successfully!");

            this.reset();
            loadReviews();

        } catch (error) {
            alert("Review Error: " + error.message);
        }
    });
}

// DISPLAY CUSTOMER REVIEWS
async function loadReviews() {
    const reviewList = document.getElementById("reviewList");

    if (!reviewList) return;

    try {
        const response = await fetch("/api/reviews");

        if (!response.ok) {
            throw new Error("Unable to load reviews");
        }

        const reviews = await response.json();
        reviewList.innerHTML = "";

        if (reviews.length === 0) {
            reviewList.textContent = "No Reviews Yet!";
            return;
        }

        reviews.forEach(review => {
            const card = document.createElement("div");

            card.style.cssText =
                "background:#252019;color:white;padding:18px;margin:15px auto;max-width:450px;border:1px solid #d4af37;border-radius:10px;";

            const name = document.createElement("h3");
            name.textContent = review.customerName;

            const stars = document.createElement("p");
            stars.textContent = "⭐".repeat(review.rating);

            const comment = document.createElement("p");
            comment.textContent = review.comment;

            card.append(name, stars, comment);
            reviewList.appendChild(card);
        });

    } catch (error) {
        console.log("Review Display Error:", error);
    }
}

// INITIAL LOAD
// LOAD MENU FROM DATABASE
async function loadDynamicMenu() {
    const menuContainer = document.getElementById("dynamicMenu");

    try {
        const response = await fetch("/api/menu");

        if (!response.ok) {
            throw new Error("Unable to load menu");
        }

        const menuItems = await response.json();
        console.log("MENU ITEMS:", menuItems);
        menuContainer.innerHTML = "";

        menuItems.forEach(item => {
            const card = document.createElement("div");
            card.className = "menu-card";

            const img = document.createElement("img");
            img.src = item.image || "https://placehold.co/400x250?text=Royal+Taste";
            img.alt = item.name;

            const name = document.createElement("h3");
            name.textContent = item.name;

            const description = document.createElement("p");
            description.textContent = item.description || "";

            const price = document.createElement("p");
            price.textContent = "₹" + item.price;

            const button = document.createElement("button");
            button.textContent = "Add to Cart";
            button.onclick = () => addToCart(item.name, item.price);

            card.append(img, name, description, price, button);
            menuContainer.appendChild(card);
        });

        if (menuItems.length === 0) {
            menuContainer.textContent = "Menu coming soon!";
        }

    } catch (error) {
        menuContainer.textContent = "Unable to load menu.";
        console.error(error);
    }
}
displayCart();
loadReviews();
loadDynamicMenu();
