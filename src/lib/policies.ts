export type PolicySlug = "shipping" | "refunds" | "privacy" | "terms";

export interface PolicySection {
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
}

export interface Policy {
  slug: PolicySlug;
  title: string;
  summary: string;
  lastUpdated: string;
  sections: PolicySection[];
}

export const POLICY_LAST_UPDATED = "21 December 2026";

/**
 * Placeholder contact details for the store. Update these in one place when
 * the real support email / WhatsApp number are ready.
 */
export const POLICY_CONTACT = {
  email: "hello@sirunalli.in",
  phoneDisplay: "+91 98765 43210",
  phoneHref: "tel:+919876543210",
  whatsappHref: "https://wa.me/919876543210",
  hours: "Monday to Saturday, 10:00 am – 6:00 pm IST",
} as const;

const SHIPPING_POLICY: Policy = {
  slug: "shipping",
  title: "Shipping Policy",
  summary:
    "How we pack, dispatch and deliver your order across India — timelines, delivery charges and payment options.",
  lastUpdated: POLICY_LAST_UPDATED,
  sections: [
    {
      heading: "When your order is dispatched",
      paragraphs: [
        "Every product is made in small batches in our home kitchen, so we don't keep large ready-made stock. Orders are usually packed and handed to the courier within 2–3 business days of being placed. Business days are Monday to Saturday, excluding public holidays.",
        "During festival weeks or spells of very heavy rain, packing may take a day longer. If that happens, we'll let you know.",
      ],
    },
    {
      heading: "How long delivery takes",
      paragraphs: [
        "Once dispatched, orders normally reach you within 3–7 business days across India, depending on your pincode and the courier partner serving your area.",
      ],
      bullets: [
        "Most metro cities and Tamil Nadu addresses arrive at the quicker end of this range.",
        "Remote, rural or uphill pincodes can take longer — sometimes up to 10 business days.",
        "Delivery estimates are indicative. Once a parcel is with the courier, the exact delivery day is in their hands.",
      ],
    },
    {
      heading: "Delivery charges",
      bullets: [
        "A flat delivery fee of ₹49 applies to orders below ₹499.",
        "Delivery is FREE on all orders of ₹499 and above.",
        "Any delivery fee is always shown clearly in your cart before you place the order.",
      ],
    },
    {
      heading: "Payment options",
      paragraphs: [
        "We accept Cash on Delivery (COD) and UPI on Delivery. You can hand over cash or scan our UPI QR code when the parcel reaches your door. Online prepaid payments are not live yet — we'll update this page when they are.",
        "If you're paying cash, please keep the exact amount ready where possible, as courier partners may not always carry change.",
      ],
    },
    {
      heading: "How we pack your order",
      paragraphs: [
        "Glass jars are wrapped in bubble wrap, sealed in leak-proof covers and cushioned with paper and other filler so they don't knock against each other in transit. Snacks and spice powders are packed in sturdy, food-safe pouches and boxes.",
        "Even with careful packing, a little oil can sometimes stain the outer box on the way. It doesn't affect the food inside. If a jar arrives broken, leaking or spoiled, please report it within 48 hours — see our Returns & Refund Policy.",
      ],
    },
    {
      heading: "Tracking your order",
      paragraphs: [
        "We don't have automated courier tracking yet. When your order is dispatched, we share the courier details with you by email or WhatsApp, and the owner personally sends updates if anything is delayed.",
        "You can also see the latest status of every order you've placed under Your orders in your account.",
      ],
    },
    {
      heading: "Please check your address and phone number",
      paragraphs: [
        "We pack and label your order exactly as entered at checkout. Please double-check your full address, landmark, pincode and mobile number before placing the order.",
        "If you notice a mistake, contact us as soon as possible. We can update the details only before the parcel is dispatched. If an order can't be delivered because the address or phone number was wrong, or because nobody was available to receive it, we may not be able to refund the delivery fee or reship it at our cost.",
      ],
    },
    {
      heading: "If your delivery is late",
      paragraphs: [
        "If your order hasn't arrived within the estimated time, email or WhatsApp us with your order number. We'll check with the courier partner and keep you updated until it's sorted.",
      ],
    },
  ],
};

const REFUNDS_POLICY: Policy = {
  slug: "refunds",
  title: "Returns & Refund Policy",
  summary:
    "Because our food is homemade and perishable, we keep returns simple and fair — here's when we'll replace or refund your order.",
  lastUpdated: POLICY_LAST_UPDATED,
  sections: [
    {
      heading: "Food is perishable — a quick note",
      paragraphs: [
        "Everything we sell is homemade food, made in small batches without heavy preservatives. Once an item has been delivered or opened, it can't be returned simply because you changed your mind or didn't enjoy the taste or texture. That's the nature of perishable food, and we hope you understand.",
      ],
    },
    {
      heading: "When we'll make it right",
      paragraphs: [
        "Please report the problem within 48 hours of delivery if:",
      ],
      bullets: [
        "Your parcel arrived damaged, broken or leaking.",
        "An item is expired, stale or spoiled.",
        "You received the wrong item, the wrong pack size, or something is missing.",
        "A seal was already broken when it reached you.",
      ],
    },
    {
      heading: "How to report a problem",
      paragraphs: [
        "Email or WhatsApp us with your order number, clear photos of the item and the outer box, and — if you have one — the unboxing video. The more we can see, the faster we can verify the issue and sort it out.",
      ],
    },
    {
      heading: "What we'll do",
      paragraphs: [
        "Once we've verified the issue, you can choose either a free replacement (sent with your next dispatch or separately at no cost to you) or a full refund for the affected item.",
        "If only part of your order is affected, we refund that item's share of the order. If the whole order is affected, we also refund the delivery fee.",
        "Refunds are sent by UPI or bank transfer within 5–7 business days of the issue being confirmed. We'll ask for your UPI ID or bank details to process it.",
      ],
    },
    {
      heading: "Cancelling an order",
      paragraphs: [
        "You can cancel an order at any time before it is dispatched for a full refund. Just email or WhatsApp us as soon as possible with your order number.",
        "Once an order has been handed to the courier, it can't be cancelled. If you refuse delivery after dispatch, the delivery fee may not be refundable.",
        "All refunds are paid via UPI or bank transfer, including for orders placed as Cash on Delivery — we'll ask for your UPI ID when the refund is approved.",
      ],
    },
    {
      heading: "What we can't accept",
      bullets: [
        "Opened, partly used or partly consumed items, unless there is a genuine quality problem.",
        "Returns because of a change of mind or personal taste preference after delivery.",
        "Problems reported more than 48 hours after delivery.",
        "Items spoiled because they were stored differently from the instructions on the pack after delivery.",
      ],
    },
    {
      heading: "Non-returnable items",
      paragraphs: [
        "For hygiene and food-safety reasons, all food products are non-returnable unless they arrive damaged, spoiled, expired or incorrect. Opened or used items cannot be returned except where the quality issue is the reason for the report.",
      ],
    },
  ],
};

const PRIVACY_POLICY: Policy = {
  slug: "privacy",
  title: "Privacy Policy",
  summary:
    "What information Sirunalli collects, why we need it, how we keep it safe and the choices you have.",
  lastUpdated: POLICY_LAST_UPDATED,
  sections: [
    {
      heading: "Who this policy is for",
      paragraphs: [
        "Sirunalli is a small, home-based food business in Tamil Nadu, India. This policy explains what personal information we collect when you use our website, create an account or place an order, why we need it, and how we keep it safe.",
      ],
    },
    {
      heading: "What we collect",
      bullets: [
        "Full name — to personalise your account and address your orders.",
        "Email address — to create and verify your account and send order updates.",
        "Mobile number (+91) — for OTP checks where needed, delivery calls and order updates.",
        "Delivery address (house/street, city, state and pincode) — only to deliver your orders.",
        "Order history — the items you've ordered, amounts, payment method chosen and delivery status.",
      ],
    },
    {
      heading: "Why we use it",
      bullets: [
        "To verify your account and keep it secure.",
        "To pack, dispatch, deliver and support your orders.",
        "To reply to your questions, complaints and refund requests.",
        "To keep accurate records for accounting and legal purposes.",
        "We don't use your information for advertising, and we don't send marketing messages without your consent.",
      ],
    },
    {
      heading: "How we store and protect it",
      paragraphs: [
        "Your data is stored in a Supabase PostgreSQL database with Row Level Security turned on. Row Level Security means the database itself enforces who can see each row: you can only read or change your own profile and orders.",
        "Login OTP codes are HMAC-hashed before they are saved, so they are never stored in plain text and can't be read back from the database.",
        "Only the store owner and the service providers who need it to run the store can access your data — for example, Supabase for database hosting and our email provider for delivering OTP messages. Everyone who handles it is limited to what they need.",
      ],
    },
    {
      heading: "We don't sell or rent your data",
      paragraphs: [
        "We don't sell, rent or trade your personal information to anyone. We share it only with delivery partners and couriers to the extent needed to deliver your order, or where the law requires us to.",
      ],
    },
    {
      heading: "Cookies",
      paragraphs: [
        "We keep cookies to the bare minimum. We only use the cookies needed to keep you logged in and to manage your login session. We don't use advertising or cross-site tracking cookies.",
      ],
    },
    {
      heading: "How long we keep your data",
      paragraphs: [
        "We keep your profile information for as long as your account is active. Order records are kept for as long as needed to handle support requests, refunds, accounting and legal requirements, after which they are deleted or anonymised.",
      ],
    },
    {
      heading: "Your rights",
      paragraphs: ["You can:"],
      bullets: [
        "View and update your name and mobile number on your Profile page at any time.",
        "Ask us for a copy of the personal data we hold about you.",
        "Ask us to correct anything that is inaccurate or incomplete.",
        "Ask us to delete your account and personal data. Some order records may need to be kept for legal or accounting reasons, and we'll tell you if that applies.",
        "To make a request, email or WhatsApp us using the contact details below.",
      ],
    },
    {
      heading: "Changes to this policy",
      paragraphs: [
        "If we change how we handle your data, we'll update this page and the 'Last updated' date. Significant changes will be clearly highlighted here.",
      ],
    },
  ],
};

const TERMS_POLICY: Policy = {
  slug: "terms",
  title: "Terms of Service",
  summary:
    "The simple ground rules for shopping with Sirunalli — who we are, how orders work, payment, and what you can expect from us.",
  lastUpdated: POLICY_LAST_UPDATED,
  sections: [
    {
      heading: "Who you're buying from",
      paragraphs: [
        "Sirunalli is a home-based food business run by a home maker in Tamil Nadu, India. We make pickles, snacks, spice powders and other homemade foods in small batches in our home kitchen and sell them directly to you through this website.",
        "By creating an account, placing an order or using this website, you agree to these terms. Please read them along with our Shipping Policy, Returns & Refund Policy and Privacy Policy.",
      ],
    },
    {
      heading: "Your account",
      paragraphs: [
        "You need an account to place an order. Please give accurate details — your real name, a working email address and a mobile number that belongs to you.",
      ],
      bullets: [
        "One account per mobile number.",
        "Keep your login details and OTPs private. You're responsible for anything done through your account.",
        "Tell us straight away if you think someone else has accessed your account.",
      ],
    },
    {
      heading: "Our products",
      paragraphs: [
        "Everything on Sirunalli is handmade, usually in small batches. Each batch can look and taste a little different from the last — colours may be slightly darker or lighter, texture can vary, and natural ingredients may settle or separate over time. Product photos are for representation, and jars, packs or labels may change from time to time.",
        "If you have allergies, please read the ingredient list on the product page carefully before ordering. Our products are made in a home kitchen that also handles mustard, sesame, peanuts, dried chillies and other common allergens.",
      ],
    },
    {
      heading: "Prices and taxes",
      paragraphs: [
        "All prices are listed in Indian Rupees (INR) and include applicable taxes. The price shown at checkout, plus any delivery fee shown there, is the amount you pay — there are no hidden charges.",
        "We may change prices or offers at any time, but an order is charged at the price shown when you place it.",
      ],
    },
    {
      heading: "Orders and acceptance",
      paragraphs: [
        "When you place an order, you'll see a confirmation on screen. That means we've received your request — it isn't acceptance of the order yet.",
        "We may accept, partly accept, decline or cancel an order if:",
      ],
      bullets: [
        "An item is out of stock or can't be made in time.",
        "We suspect fraud, misuse or repeated refused deliveries.",
        "There was a pricing or listing error.",
        "The delivery address is outside our serviceable area.",
        "If we cancel all or part of an order that you've already paid for, any amount paid for the cancelled part is refunded in full. Otherwise, we'll simply let you know and nothing is charged.",
      ],
    },
    {
      heading: "Stock availability",
      paragraphs: [
        "Because we cook in small batches, stock is limited and shown on each product page. If an item in your order runs out before we pack it, we'll contact you to offer a replacement, a partial order or a refund for that item.",
      ],
    },
    {
      heading: "Payment",
      paragraphs: [
        "We currently accept Cash on Delivery (COD) and UPI on Delivery. Online payments by card, net banking or wallet are not live yet.",
        "Please don't share card details or send money to anyone claiming to represent Sirunalli until online payments are officially announced on this website.",
      ],
    },
    {
      heading: "Cancellations, returns and refunds",
      paragraphs: [
        "Cancellations, returns and refunds are handled under our Returns & Refund Policy, which forms part of these terms. In short: you can cancel any time before dispatch, and if something arrives damaged, spoiled or wrong, report it within 48 hours with photos and we'll replace it or refund you.",
      ],
    },
    {
      heading: "Our content",
      paragraphs: [
        "All text, photographs, product descriptions, our name and logo on this website belong to Sirunalli. Please don't copy, republish or use them for commercial purposes without our written permission. You're always welcome to share links to our pages.",
      ],
    },
    {
      heading: "Limitation of liability",
      paragraphs: [
        "We take great care with our food, packing and deliveries, but our responsibility for any order is limited to the amount you paid for it. We aren't liable for indirect losses or for delays caused by events outside our reasonable control — such as courier disruptions, natural calamities, strikes or government restrictions.",
        "Nothing in these terms takes away rights you have under Indian consumer law.",
      ],
    },
    {
      heading: "Governing law",
      paragraphs: [
        "These terms are governed by the laws of India. Any dispute will be subject to the exclusive jurisdiction of the courts in Tamil Nadu.",
      ],
    },
    {
      heading: "Changes to these terms",
      paragraphs: [
        "We may update these terms as the store grows. When we do, we'll change the 'Last updated' date on this page. If you keep shopping with us after a change, the updated terms apply.",
      ],
    },
  ],
};

export const POLICIES: Policy[] = [
  SHIPPING_POLICY,
  REFUNDS_POLICY,
  PRIVACY_POLICY,
  TERMS_POLICY,
];

export function getPolicyBySlug(slug: PolicySlug): Policy {
  const policy = POLICIES.find((item) => item.slug === slug);
  if (!policy) {
    throw new Error(`Unknown policy slug: ${slug}`);
  }
  return policy;
}
