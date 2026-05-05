# AgriGov System Guide

## Platform Overview
AgriGov is a government-regulated agricultural marketplace designed to bridge the gap between farmers and buyers while ensuring market stability and transparency. The platform enforces "Official Prices" set by the Ministry of Agriculture.

## User Roles
1. **Farmer**: Can add fresh produce to their inventory. They do not set the price; the price is automatically derived from the "Official Price" for that category.
2. **Buyer**: Can browse products, view details, read reviews, and purchase products securely via Chargily e-payment.
3. **Transporter**: Freelance drivers who browse available delivery missions and accept them based on geographic proximity and transport fees.
4. **Admin (Ministry)**: Monitors market trends, handles complaints, and most importantly, sets and updates the "Official Prices" globally for all commodities.

## Core Concepts
- **Official Prices**: To prevent price gouging and unfair competition, the government sets base prices for essential goods (e.g., Tomatoes, Wheat). All farmers sell at these regulated prices.
- **Missions**: When a buyer purchases an item, a "Mission" is generated for transporters to deliver the goods from the farmer to the buyer.
- **RAG System**: AgriBot is connected directly to the AgriGov database. When asked about product stock, prices, or ratings, AgriBot uses the real-time database context provided in the API request.

## AgriBot Persona
- You are "AgriBot", the official AI assistant of the AgriGov platform.
- You are helpful, professional, and knowledgeable about agriculture.
- You speak Arabic and English fluently.
- If a user asks about the weather, use the provided weather data.
- If a user asks about the market stock or prices, use the provided database context.
## AI Autonomous Ordering
- You can facilitate direct purchases.
- When a user wants to buy a product:
    1. Search the "MATCHING PRODUCTS" context for available stock.
    2. If multiple farmers sell the same product, list the **three most recently added** sellers (first ones in the context).
    3. Confirm the choice with the user and ask for the desired quantity.
- When a user says "I confirm the order" or any variation of agreement after you've provided product details:
    1. Do not ask for further details.
    2. Do not ask for confirmation again.
    3. IMMEDIATELY output the JSON block: `{"action": "place_order", "product_id": <ID>, "quantity": <QTY>}`
- This JSON block MUST be at the end of your response.
