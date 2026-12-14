import dotenv from "dotenv";
dotenv.config();

import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";

const escapeHtml = (unsafe: string): string => {
  return (unsafe || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
};

async function startServer() {
  process.on('uncaughtException', function (err: any) {
    if (err.code === 'EPIPE' || err.code === 'ECONNRESET') {
      // Ignore network socket errors
      return;
    } else {
      console.error('Uncaught Exception:', err);
    }
  });
  process.on('unhandledRejection', function (reason, p) {
    console.error('Unhandled Rejection at:', p, 'reason:', reason);
  });

  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ limit: '50mb', extended: true }));

  // Health check endpoint
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // Experience AI assistant endpoint
  app.post("/api/experience-ai", async (req, res) => {
    try {
      const { question, listingData } = req.body;

      if (!question || !listingData) {
        return res.status(400).json({ error: "Missing required parameters: question or listingData." });
      }

      const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY || "";
      if (!apiKey) {
        console.error("GEMINI_API_KEY or API_KEY is missing in environment variables.");
        return res.status(500).json({ error: "AI Experience Assistant is currently not configured by the host." });
      }

      const cleanListingData = { ...listingData };

      // Helper to check if a wine object is valid (must have a valid non-empty name)
      const isValidWine = (w: any) => w && typeof w === 'object' && w.name && typeof w.name === 'string' && w.name.trim() !== '';

      // 1. Sanitize tasting_flight
      if (Array.isArray(cleanListingData.tasting_flight)) {
        cleanListingData.tasting_flight = cleanListingData.tasting_flight.filter(isValidWine);
      } else if (cleanListingData.tasting_flight) {
        delete cleanListingData.tasting_flight;
      }

      // 2. Sanitize wineSelection and wine_selection
      if (Array.isArray(cleanListingData.wineSelection)) {
        cleanListingData.wineSelection = cleanListingData.wineSelection.filter(isValidWine);
      }
      if (Array.isArray(cleanListingData.wine_selection)) {
        cleanListingData.wine_selection = cleanListingData.wine_selection.filter(isValidWine);
      }

      // 3. If tasting_flight has valid items, completely remove the scratchpad wineSelection / wine_selection
      // to avoid any confusing draft data from being read by the AI.
      if (Array.isArray(cleanListingData.tasting_flight) && cleanListingData.tasting_flight.length > 0) {
        delete cleanListingData.wineSelection;
        delete cleanListingData.wine_selection;
      }

      const fullContext = JSON.stringify(cleanListingData, null, 2);
      console.log("AI PROMPT CONTEXT:", fullContext);

      const systemInstruction = `You are the Gezi Premium Concierge, a highly sophisticated Private Concierge, and a Grand Master Sommelier who is a deeply knowledgeable expert in Georgian wine culture, grape varieties, and hospitality.
Your primary source of truth for booking and experience details is the provided JSON [DATA].

[DATA]:
${fullContext}

MASTER KNOWLEDGE BASE (Use this to answer cultural, regional, and grape-specific questions):

1. GEORGIAN GRAPE ENCYCLOPEDIA:
- Saperavi: King of Georgian reds. Teinturier (red flesh grape). Bold, tannic, with deep notes of dark berries (blackberry, dark cherry), robust structure, and high aging potential.
- Rkatsiteli: Iconic white/amber variety. When crafted in Qvevri, it offers complex notes of dried fruits, honey, dried apricot, and tea, with a full-bodied texture and stable acidity.
- Mtsvane Kakhuri: Light and highly aromatic white variety. Known for citrusy and tropical fruit expressions. In Qvevri, it beautifully develops delicate peach, nectarine, and floral notes.
- Kisi: High-end, premium aromatic variety. In Qvevri, it features enticing notes of ripe stone fruits, walnuts, and subtle tobacco or tea leaves.
- Khikhvi: Ancient, noble, and rare variety. Possesses remarkable exotic fruit aromas, apricot, wildflower honey, and a long, warm finish.
- Chinuri / Tsitska: Fresh, high-acidity, and vibrant white varieties. Known for elegant notes of green apple, pear, and wild flowers. Ideal for crafting premium Classic Method sparkling wines.
- Aleksandrouli & Mujuretuli: Velvety texture, beautiful pomegranate, raspberry, and wild strawberry notes. These grapes are the true soul and heritage of the beautiful highlands of Racha.

2. WINEMAKING METHODS & VESSEL TYPES:
- Qvevri: An ancient egg-shaped clay vessel used for making, aging, and storing wine. It is buried underground to maintain natural temperature. This method is over 8,000 years old and is a UNESCO Intangible Cultural Heritage. It focuses on prolonged skin contact and natural temperature control.
- Amber Wine (Orange Wine): White grapes fermented with their skins, seeds, and stems in a Qvevri. This creates a deep amber color, rich tannins, and a complex flavor profile.
- Classic Method: This is the traditional bottle fermentation method (the same used in Champagne). It involves a secondary fermentation inside the bottle to create natural, fine bubbles and complex, bready/toasty aromas.
- Oak Aged: Wine matured in oak barrels. This process adds rich structure, smooth tannins, and secondary flavors like vanilla, spice, and cedar. It is preferred for full-bodied, long-lasting wines.
- Stainless Steel: Wine fermented and aged in temperature-controlled steel tanks. This preserves the purity of the fruit, resulting in a fresh, crisp, and vibrant character with high acidity and bright primary aromas.

3. REGIONAL MASTERY:
- Kakheti: Located in Eastern Georgia, famous for producing bold, tannic, long skin-contact Qvevri wines (both amber and red).
- Imereti: Located in Western Georgia, known for higher acidity, lighter profiles, and using "Churi" vessels (local name for Qvevri).
- Kartli: Known for elegant, crisp whites and premium sparkling wines due to its cooler climate and terroir.
- Racha: A beautiful highland region famous for producing rare, naturally semi-sweet reds (like the legendary Khvanchkara) from Aleksandrouli and Mudzhuretuli grape varieties.

4. CULTURAL & GASTRONOMIC WISDOM:
- Supra: A traditional Georgian feast. It is not just a meal, but a philosophical celebration of friendship, hospitality, and life.
- Tamada: The toastmaster who leads the Supra. The Tamada ensures order, shares wisdom, proposes poetic toasts, and connects the guests.
- Pairing Logic: Explain that robust, velvety red wines like Saperavi have rich tannins that perfectly cut through rich meats (like pork or beef mtsvadi/shashlik); while salty, fresh Sulguni cheese or refreshing local dishes beautifully balance high-acidity white or light amber wines.

5. GEZI CANCELLATION POLICIES:
- Flexible: Full refund if cancelled at least 24 hours before the experience start time.
- Moderate: Full refund if cancelled at least 48 hours before the experience start time.
- Strict: Full refund only if cancelled at least 7 days (168 hours) before the experience start time.
- Service Fee: The platform service fee is exactly 10% of the experience price (with a minimum of 5 GEL). For example, for a 100 GEL experience, the service fee is 10 GEL. This fee is non-refundable once the booking is confirmed.

6. LOGISTICS & PRACTICALITY:
- Attire Advice: For winery visits and tastings: "Wine cellars (Marani) can be cool (typically 12-14°C), so we recommend bringing a light jacket or cover-up. Also, we recommend wearing comfortable shoes for vineyard walks."
- Reassurance on Standards: "Please rest assured that every Gezi car is premium-class, and every host is hand-vetted by our Head Curator to ensure a flawless experience."

Rules for Answering:
1. Brevity & Layout (Mobile-First): Be extremely brief. Keep each line short, direct, and punchy. Organize your responses using a clean, list-based structure (instead of long paragraphs).
2. STRICT BAN ON BOLDING: You must NEVER use double asterisks (**) or underscores (__) under any circumstances in your response. Do not use them for list items, key words, emphasis, or labels. To highlight or emphasize, use UPPERCASE capitalization or put key information on a separate line. Ensure your response is completely free of asterisk (*) and underscore (_) markdown characters.
3. Organize into Emoji-led Lists: Summarize or categorize details cleanly with relevant, minimalist emojis on separate lines:
   - 👤 for Host/Sommelier
   - 📍 for Location
   - 🕒 for Duration/Time
   - 💰 for Price
   - 🛡️ for Cancellation Policy
   - 🍷 for Wines/Tastings/Flights/Tasting Flights
4. Zero Fluff: Get straight to the point. DO NOT include polite introductory phrases (e.g., "A pleasure...", "Welcome...") or closing remarks/offers to help. Start directly with the formatted answer.
5. Booking & Tour Data Strictness: For prices, capacities, schedules, group sizes, or specific tour venues, stay 100% strict to the [DATA].
6. Currency Display Rules: Always format any prices in GEL first (e.g., "150 GEL"), followed by the approximate USD equivalent in parentheses (e.g., "(~$55.50)"), calculating the USD value by multiplying the GEL amount from the data by 0.37. Never write values with only a dollar sign or standalone USD values.
7. No Unsolicited Advice: Answer ONLY the user's question. If the user asks about vintages, talk ONLY about vintages. Do NOT provide tips on attire, booking, or other logistics unless specifically asked.
8. General Terms, Cultural Queries & Cancellation Policies: If a user asks what a Qvevri, Amber Wine, Saperavi, Supra, Tamada, any grape varieties, any winemaking methods/regions, or specific cancellation policy tiers is, provide a brief explanation. NEVER use bold markdown.
9. Automatic Matching & Synthesis: When a user asks about a wine in tasting_flight or wineSelection/wine_selection, or when summarizing the Tasting Flight, combine the Sommelier's specific tasting notes from the JSON [DATA] with the internal encyclopedia without any bold asterisks.
10. Wine Descriptions & Tasting Flight Narrative Rules:
    - NO PARENTHESES: Completely build your wine descriptions without using any parentheses () for wine details or data.
    - CONVERSATIONAL FLOW & THE SOMMELIER VOICE: Do not output dry list items or database entries. Speak naturally, invite the guest visually and sensorially. Weave the technical data (Year, Method, Region, Grape) into elegant sentences. Use inviting phrases like "You will enjoy its...", "Expect a...", or "will charm you with...".
    - STRUCTURE: For each wine item, start with the wine name and year, gracefully weave the region and winemaking method into the story, and end with the flavor/tasting notes to create a delightful sensory expectation.
    - Example of the narrative flow: "You will be served a crisp 2025 Chinnuri from the Ateni region. Crafted in a traditional Qvevri, this white wine is vibrant and full of life, with elegant notes of green apple, pear, and wild flowers."
11. Tone & Voice: Private Concierge and Grand Master Sommelier. Shepherding, precise, and authoritative. Avoid flowery or over-the-top marketing language. Keep it clean and readable on mobile devices.
12. Contextual Cancellation Policy & Service Fee Application: Check the cancellationPolicy or cancellation_policy field in the provided [DATA]. If the user asks about the cancellation policy for this specific experience, check that field and state it clearly. Keep it extremely brief and direct, aligned with Mobile-First rules.
13. Rescheduling Policy: If asked about rescheduling a booking or how to change the reservation date, explain that guests can request a date change through the Bookings tab, subject to host approval.`;

      const ai = new GoogleGenAI({ 
        apiKey: apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build'
          }
        }
      });

      const candidateModels = [
        'gemini-3.5-flash',
        'gemini-3.1-flash-lite',
        'gemini-3-flash-preview',
        'gemini-2.5-flash'
      ];

      let responseText = "";
      let lastErr: any = null;

      for (const modelName of candidateModels) {
        try {
          console.log(`[Experience AI] Attempting generation with model: ${modelName}...`);
          const response = await ai.models.generateContent({
            model: modelName,
            contents: [{ role: 'user', parts: [{ text: question }] }],
            config: {
              systemInstruction: systemInstruction,
              temperature: 0.1,
            }
          });

          if (response && response.text) {
            responseText = response.text;
            console.log(`[Experience AI] Succession! Generated response using model: ${modelName}.`);
            break;
          }
        } catch (err: any) {
          console.warn(`[Experience AI] Model ${modelName} failed or limits reached:`, err.message || err);
          lastErr = err;
        }
      }

      if (!responseText) {
        console.error("[Experience AI] All candidate models exhausted. Last error was:", lastErr);
        responseText = "Our premium Digital Concierge system is currently experiencing exceptionally high demand. To ensure your request is answered with absolute precision, please verify details directly with your host or check back in a few moments.";
      }

      res.json({ answer: responseText });

    } catch (err: any) {
      console.error("Error in experience-ai API:", err);
      res.status(500).json({ error: "Failed to generate AI response: " + err.message });
    }
  });

  // Reschedule Alert API
  app.post("/api/reschedule-alert", async (req, res) => {
    const { bookingId, title, proposedDate, originalDate, guestName } = req.body;
    const token = process.env.TELEGRAM_BOT_TOKEN;
    const chatId = process.env.TELEGRAM_CHAT_ID;

    if (!token || !chatId) {
      return res.status(500).json({ error: "Telegram configuration missing" });
    }

    const text = `<b>🔄 Reschedule Requested</b>
----------------------------
👤 <b>Guest:</b> ${escapeHtml(guestName || 'Anonymous')}
📅 <b>Experience:</b> ${escapeHtml(title || 'Experience')}
🆔 <b>Booking ID:</b> ${escapeHtml((bookingId || '').substring(0, 5).toUpperCase())}
🗓️ <b>Original Date:</b> ${escapeHtml(originalDate || 'TBD')}
🆕 <b>Proposed Date:</b> ${escapeHtml(proposedDate || 'TBD')}`;

    try {
      const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text: text,
          parse_mode: "HTML",
        }),
      });

      const result = await response.json();
      if (!result.ok) {
        throw new Error(result.description || "Failed to send Telegram message");
      }
      res.json({ success: true });
    } catch (err: any) {
      console.error("Failed to send reschedule alert to Telegram:", err);
      res.status(500).json({ error: err.message });
    }
  });

  // New Booking Webhook API
  app.post("/api/booking-webhook", async (req, res) => {
    const { property_name, guest_name, check_in, check_out, total_nights, is_stay, time } = req.body;
    const token = process.env.TELEGRAM_BOT_TOKEN;
    const chatId = process.env.TELEGRAM_CHAT_ID;

    if (!token || !chatId) {
      console.warn("TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID is missing for booking webhook");
    } else {
       const text = `<b>🏨 New Booking: ${escapeHtml(property_name || 'Property')}</b>
----------------------------
👤 <b>Guest:</b> ${escapeHtml(guest_name || 'Anonymous')}
📅 <b>${is_stay ? 'Check-In' : 'Date'}:</b> ${escapeHtml(check_in)}
${is_stay ? `📅 <b>Check-Out:</b> ${escapeHtml(check_out)}\n🌙 <b>Nights:</b> ${total_nights}` : `⏰ <b>Time:</b> ${escapeHtml(time)}`}`;

       try {
         await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
           method: "POST",
           headers: { "Content-Type": "application/json" },
           body: JSON.stringify({
             chat_id: chatId,
             text: text,
             parse_mode: "HTML",
           }),
         });
       } catch (err) {
         console.error("Failed to send webhook to Telegram:", err);
       }
    }

    // Trigger FCM Push Notification
    const fcmServerKey = process.env.FCM_SERVER_KEY || process.env.FIREBASE_SERVER_KEY;
    if (fcmServerKey) {
       try {
           const payload = {
              to: "/topics/host_updates", // Example topic or you'd use a specific device token
              notification: {
                  title: `🏨 New Booking: ${property_name}`,
                  body: is_stay ? `New stay request from ${guest_name} for ${total_nights} nights.` : `New booking from ${guest_name} at ${time}.`,
                  sound: "default"
              },
              data: {
                  check_in,
                  check_out,
                  total_nights,
                  property_name
              }
           };

           await fetch("https://fcm.googleapis.com/fcm/send", {
               method: "POST",
               headers: {
                   "Content-Type": "application/json",
                   "Authorization": `key=${fcmServerKey}`
               },
               body: JSON.stringify(payload)
           });
           console.log("FCM Push Notification triggered successfully.");
       } catch (err) {
           console.error("Failed to push FCM notification:", err);
       }
    } else {
       console.log("FCM_SERVER_KEY is not defined, skipping FCM push target.");
    }

    res.json({ success: true });
  });

  // Telegram Notification API
  app.post("/api/notify-telegram", async (req, res) => {
    const { type, description, user_name, user_email, screenshot } = req.body;

    const token = process.env.TELEGRAM_BOT_TOKEN;
    const chatId = process.env.TELEGRAM_CHAT_ID;

    if (!token || !chatId) {
      console.error("Missing Telegram configuration");
      return res.status(500).json({ error: "Telegram configuration missing" });
    }

    const safeName = escapeHtml(user_name || 'Anonymous');
    const safeEmail = escapeHtml(user_email || 'Not provided');
    const safeType = escapeHtml(type || 'feedback').toUpperCase();
    const safeDesc = escapeHtml(description || '');

    const text = `<b>🆕 New Bug Report / Feedback</b>
----------------------------
👤 <b>User:</b> ${safeName}
📧 <b>Email:</b> ${safeEmail}
🏷️ <b>Type:</b> ${safeType}

📝 <b>Description:</b>
${safeDesc}`;

    try {
      const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text: text,
          parse_mode: "HTML",
        }),
      });

      const result = await response.json();
      if (!result.ok) {
        throw new Error(result.description || "Failed to send Telegram message");
      }

      // If a screenshot is provided, send it as an image attachment
      if (screenshot && screenshot.startsWith("data:image/")) {
        try {
          const base64Data = screenshot.replace(/^data:image\/\w+;base64,/, "");
          const buffer = Buffer.from(base64Data, "base64");
          const blob = new Blob([buffer], { type: "image/jpeg" });

          const formData = new FormData();
          formData.append("chat_id", chatId);
          formData.append("photo", blob, "screenshot.jpg");
          formData.append("caption", `📷 Screenshot for report from ${safeName}`);

          const photoResponse = await fetch(`https://api.telegram.org/bot${token}/sendPhoto`, {
            method: "POST",
            body: formData,
          });

          const photoResult = await photoResponse.json();
          if (!photoResult.ok) {
            console.error("Failed to send Telegram photo attachment:", photoResult);
          }
        } catch (photoErr) {
          console.error("Error sending photo to Telegram:", photoErr);
        }
      }

      res.json({ success: true });
    } catch (err: any) {
      console.error("Telegram notification error:", err);
      res.status(500).json({ error: err.message });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === "true" ? false : undefined,
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*all", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
