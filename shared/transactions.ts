export type InputFormat = "whatsapp" | "voice" | "photo" | "pdf";
export type Decision = "approved" | "partial" | "clarify" | "hold";
export type MatchStatus = "matched" | "uncertain" | "no_match";
export type GuardStatus = "passed" | "blocked" | "needs_review";

export type CatalogueMatch = {
  rawReference: string;
  sku: string | null;
  canonicalName: string | null;
  confidence: number;
  status: MatchStatus;
  evidence: string;
};

export type LineItem = {
  rawReference: string;
  sku: string | null;
  name: string;
  requestedQty: number | null;
  fulfillableQty: number;
  unit: string;
  unitPrice: number;
  amount: number;
  match: CatalogueMatch;
};

export type RuleCheck = {
  label: string;
  value: string;
  status: "pass" | "warn" | "fail";
  detail: string;
};

export type TransactionCase = {
  id: string;
  shortLabel: string;
  customer: string;
  customerCode: string;
  language: "Marathi" | "Hindi" | "Hinglish" | "English";
  languageCode: string;
  inputFormat: InputFormat;
  inputLabel: string;
  sourceName: string;
  sourcePreview: string;
  receivedAt: string;
  orderDate: string;
  extracted: {
    customerName: string;
    phone: string;
    currency: "INR";
    total: number;
    requestedDate: string;
    reference: string;
  };
  items: LineItem[];
  rules: RuleCheck[];
  decision: Decision;
  decisionTitle: string;
  decisionReason: string;
  confidence: number;
  reply: string;
  replyEnglish: string;
  guard: { status: GuardStatus; detail: string; checks: string[] };
  timeline: { time: string; label: string; detail: string; tone: "teal" | "saffron" | "red" | "muted" }[];
  json: Record<string, unknown>;
};

const match = (
  rawReference: string,
  sku: string | null,
  canonicalName: string | null,
  confidence: number,
  status: MatchStatus,
  evidence: string,
): CatalogueMatch => ({ rawReference, sku, canonicalName, confidence, status, evidence });

export const demoCases: TransactionCase[] = [
  {
    id: "vf-001",
    shortLabel: "Marathi voice note",
    customer: "Kesar Stores",
    customerCode: "CUS-042",
    language: "Marathi",
    languageCode: "mr-IN",
    inputFormat: "voice",
    inputLabel: "Voice note · 0:18",
    sourceName: "audio_2026-12-03_1901.ogg",
    sourcePreview: "मॅगी बारा वाला बॉक्स तीन पाठवा आणि आटा पाच किलो दोन.",
    receivedAt: "19:01:12",
    orderDate: "03 Dec 2026",
    extracted: { customerName: "Kesar Stores", phone: "+91 98204 11872", currency: "INR", total: 3600, requestedDate: "05 Dec 2026", reference: "KS-PO-8841" },
    items: [
      { rawReference: "मॅगी बारा वाला बॉक्स", sku: "MAG-12", name: "Maggi 12-pack case", requestedQty: 3, fulfillableQty: 3, unit: "case", unitPrice: 720, amount: 2160, match: match("मॅगी बारा वाला बॉक्स", "MAG-12", "Maggi 12-pack case", 0.98, "matched", "Alias + pack-size match from catalogue") },
      { rawReference: "आटा पाच किलो", sku: "AAT-05", name: "Aashirvaad Atta 5 kg", requestedQty: 2, fulfillableQty: 2, unit: "bag", unitPrice: 720, amount: 1440, match: match("आटा पाच किलो", "AAT-05", "Aashirvaad Atta 5 kg", 0.95, "matched", "Marathi synonym + weight match") },
    ],
    rules: [
      { label: "Stock", value: "5 / 5 units", status: "pass", detail: "All requested units are available." },
      { label: "Credit", value: "₹18,400 / ₹50,000", status: "pass", detail: "Projected balance stays within limit." },
      { label: "History", value: "94% on time", status: "pass", detail: "12 of 13 recent invoices paid on time." },
      { label: "Commit gate", value: "Human approval", status: "warn", detail: "Reservation will be committed only after approval." },
    ],
    decision: "approved",
    decisionTitle: "Ready for approval",
    decisionReason: "Catalogue matches are strong, stock is complete, and Kesar Stores has enough credit headroom.",
    confidence: 0.96,
    reply: "नमस्कार Kesar Stores! तुमची ऑर्डर मिळाली आहे: Maggi 12-pack case × 3 आणि Aashirvaad Atta 5 kg × 2. एकूण ₹3,600. स्टॉक उपलब्ध आहे. कृपया कन्फर्म करा; तुमची ऑर्डर राखून ठेवण्यासाठी आमच्या टीमची मंजुरी बाकी आहे.",
    replyEnglish: "Hello Kesar Stores! We received 3 Maggi 12-pack cases and 2 Aashirvaad Atta 5 kg bags. Total ₹3,600. Stock is available; team approval is pending before reservation.",
    guard: { status: "passed", detail: "Safe to send after approval", checks: ["Marathi language preserved", "No unsupported delivery promise", "Total matches extracted order", "Approval gate disclosed"] },
    timeline: [
      { time: "19:01:12", label: "Voice received", detail: "Marathi audio note attached", tone: "muted" },
      { time: "19:01:14", label: "Transcribed", detail: "SIE speech → text · 0.97", tone: "teal" },
      { time: "19:01:16", label: "Matched", detail: "2 / 2 catalogue references", tone: "teal" },
      { time: "19:01:17", label: "Decision", detail: "Ready for approval", tone: "saffron" },
    ],
    json: { transaction_id: "vf-001", decision: "approval_required", currency: "INR", total: 3600, language: "mr-IN", matches: [{ sku: "MAG-12", confidence: 0.98 }, { sku: "AAT-05", confidence: 0.95 }], guard: "passed" },
  },
  {
    id: "vf-002",
    shortLabel: "Hinglish WhatsApp",
    customer: "Shivam Kirana",
    customerCode: "CUS-017",
    language: "Hinglish",
    languageCode: "hi-Latn-IN",
    inputFormat: "whatsapp",
    inputLabel: "WhatsApp text · 4 msgs",
    sourceName: "whatsapp_thread_017.txt",
    sourcePreview: "Bhai 10 atta 5kg aur 4 tel bhej do. Same rate? Kal dispatch karna pls.",
    receivedAt: "18:48:09",
    orderDate: "03 Dec 2026",
    extracted: { customerName: "Shivam Kirana", phone: "+91 99871 44310", currency: "INR", total: 5820, requestedDate: "04 Dec 2026", reference: "WA-017-884" },
    items: [
      { rawReference: "atta 5kg", sku: "AAT-05", name: "Aashirvaad Atta 5 kg", requestedQty: 10, fulfillableQty: 10, unit: "bag", unitPrice: 540, amount: 5400, match: match("atta 5kg", "AAT-05", "Aashirvaad Atta 5 kg", 0.99, "matched", "Exact weight + catalogue alias") },
      { rawReference: "tel", sku: "SUN-01", name: "Fortune Sunflower Oil 1 L", requestedQty: 4, fulfillableQty: 4, unit: "bottle", unitPrice: 105, amount: 420, match: match("tel", "SUN-01", "Fortune Sunflower Oil 1 L", 0.91, "matched", "Hinglish category alias + customer history") },
    ],
    rules: [
      { label: "Stock", value: "14 / 14 units", status: "pass", detail: "Full order can be fulfilled." },
      { label: "Credit", value: "₹7,300 / ₹40,000", status: "pass", detail: "Headroom remains after this order." },
      { label: "Rate", value: "Current price list", status: "pass", detail: "Requested rate matches current distributor price list." },
      { label: "Commit gate", value: "Human approval", status: "warn", detail: "Reservation is not committed until an operator approves." },
    ],
    decision: "approved",
    decisionTitle: "Ready for approval",
    decisionReason: "The order is unambiguous, fully in stock, and within credit. The reservation still waits for an explicit operator approval.",
    confidence: 0.97,
    reply: "Haan Shivam bhai — 10 Aashirvaad Atta 5 kg aur 4 Fortune Oil 1 L ready hain. Total ₹5,820. Same current rate par kal dispatch hoga, operator approval ke baad. Order ID: VF-884.",
    replyEnglish: "Ready: 10 Aashirvaad Atta 5 kg and 4 Fortune Oil 1 L. Total ₹5,820 at the current rate; dispatch tomorrow after operator approval. Order ID VF-884.",
    guard: { status: "passed", detail: "Message can be sent", checks: ["Hinglish tone preserved", "No price invention", "Dispatch date sourced from request", "Total reconciles"] },
    timeline: [
      { time: "18:48:09", label: "WhatsApp received", detail: "4-message thread grouped", tone: "muted" },
      { time: "18:48:10", label: "Extracted", detail: "2 line items · 0.98", tone: "teal" },
      { time: "18:48:11", label: "Rules passed", detail: "Auto-confirm threshold", tone: "teal" },
      { time: "18:48:12", label: "Message ready", detail: "Guard passed", tone: "teal" },
    ],
    json: { transaction_id: "vf-002", decision: "confirmed", currency: "INR", total: 5820, language: "hi-Latn-IN", matches: [{ sku: "AAT-05", confidence: 0.99 }, { sku: "SUN-01", confidence: 0.91 }], guard: "passed" },
  },
  {
    id: "vf-003",
    shortLabel: "Hindi handwritten photo",
    customer: "Om Sai General Store",
    customerCode: "CUS-063",
    language: "Hindi",
    languageCode: "hi-IN",
    inputFormat: "photo",
    inputLabel: "Handwritten photo · JPG",
    sourceName: "chit_om_sai_1203.jpg",
    sourcePreview: "ओम साईं\nचीनी 5??\nबिस्कुट 2 पेटी\nकल सुबह",
    receivedAt: "17:32:44",
    orderDate: "03 Dec 2026",
    extracted: { customerName: "Om Sai General Store", phone: "+91 98711 22019", currency: "INR", total: 0, requestedDate: "04 Dec 2026", reference: "CHIT-OS-12" },
    items: [
      { rawReference: "चीनी 5??", sku: null, name: "Unresolved sugar reference", requestedQty: null, fulfillableQty: 0, unit: "sack", unitPrice: 0, amount: 0, match: match("चीनी 5??", null, null, 0.54, "no_match", "OCR quantity and product line are ambiguous: 5 or 8") },
      { rawReference: "बिस्कुट 2 पेटी", sku: "BRI-24", name: "Britannia assorted biscuits", requestedQty: 2, fulfillableQty: 2, unit: "case", unitPrice: 840, amount: 1680, match: match("बिस्कुट 2 पेटी", "BRI-24", "Britannia assorted biscuits", 0.88, "matched", "Hindi category + case alias") },
    ],
    rules: [
      { label: "OCR confidence", value: "54%", status: "fail", detail: "The handwritten sugar quantity is not reliably legible." },
      { label: "Catalogue", value: "1 / 2 clear", status: "warn", detail: "Sugar SKU is likely, but quantity ambiguity blocks pricing." },
      { label: "Stock", value: "Unknown", status: "warn", detail: "Cannot reserve until quantity is confirmed." },
      { label: "Next action", value: "Ask buyer", status: "pass", detail: "Clarification is safer than guessing 5 vs 8." },
    ],
    decision: "clarify",
    decisionTitle: "Clarification required",
    decisionReason: "The photo says “चीनी 5??”; the agent will not invent a quantity or total. It asks the buyer to confirm.",
    confidence: 0.54,
    reply: "नमस्ते Om Sai ji — आपकी पर्ची में चीनी की मात्रा साफ़ नहीं दिख रही है (5 या 8 बोरी?). कृपया मात्रा कन्फर्म करें। बिस्कुट की 2 पेटी नोट कर ली है; पूरी राशि मात्रा मिलने के बाद बताऊँगा।",
    replyEnglish: "The sugar quantity in your note is unclear (5 or 8 sacks). Please confirm; 2 biscuit cases are noted and the total will follow.",
    guard: { status: "passed", detail: "Clarification message is safe to send", checks: ["No guessed quantity", "Hindi preserved", "Partial extraction disclosed", "No reservation claim"] },
    timeline: [
      { time: "17:32:44", label: "Photo received", detail: "Handwritten chit attached", tone: "muted" },
      { time: "17:32:46", label: "OCR extracted", detail: "4 lines · sugar qty uncertain", tone: "saffron" },
      { time: "17:32:47", label: "Guess blocked", detail: "54% confidence below 80%", tone: "red" },
      { time: "17:32:48", label: "Clarification ready", detail: "Hindi reply + guard pass", tone: "teal" },
    ],
    json: { transaction_id: "vf-003", decision: "clarify", currency: "INR", total: null, language: "hi-IN", unresolved: [{ field: "sugar.quantity", candidates: [5, 8], confidence: 0.54 }], guard: "passed" },
  },
  {
    id: "vf-004",
    shortLabel: "English PDF PO",
    customer: "Narmada Retail Hub",
    customerCode: "CUS-028",
    language: "English",
    languageCode: "en-IN",
    inputFormat: "pdf",
    inputLabel: "Purchase order · 2 pages",
    sourceName: "PO_NRH_2098.pdf",
    sourcePreview: "PURCHASE ORDER #NRH-2098\nMaggi 12-pack case — 40\nAashirvaad Atta 5 kg — 20\nRequired: 05 Dec 2026",
    receivedAt: "16:18:27",
    orderDate: "03 Dec 2026",
    extracted: { customerName: "Narmada Retail Hub", phone: "+91 79955 39001", currency: "INR", total: 39600, requestedDate: "05 Dec 2026", reference: "NRH-2098" },
    items: [
      { rawReference: "Maggi 12-pack case", sku: "MAG-12", name: "Maggi 12-pack case", requestedQty: 40, fulfillableQty: 24, unit: "case", unitPrice: 720, amount: 17280, match: match("Maggi 12-pack case", "MAG-12", "Maggi 12-pack case", 0.99, "matched", "Exact SKU description") },
      { rawReference: "Aashirvaad Atta 5 kg", sku: "AAT-05", name: "Aashirvaad Atta 5 kg", requestedQty: 20, fulfillableQty: 20, unit: "bag", unitPrice: 540, amount: 10800, match: match("Aashirvaad Atta 5 kg", "AAT-05", "Aashirvaad Atta 5 kg", 0.99, "matched", "Exact SKU description") },
    ],
    rules: [
      { label: "Stock", value: "44 / 60 units", status: "warn", detail: "16 Maggi cases are short; atta is fully available." },
      { label: "Credit", value: "₹21,600 / ₹75,000", status: "pass", detail: "Partial-fill value is within headroom." },
      { label: "Policy", value: "Partial fill allowed", status: "pass", detail: "Customer accepts split dispatches in account policy." },
      { label: "Commit gate", value: "Human approval", status: "warn", detail: "Reservation changes stock and needs an operator sign-off." },
    ],
    decision: "partial",
    decisionTitle: "Partial fill proposed",
    decisionReason: "The PO is clear and within credit, but only 24 of 40 Maggi cases are in stock. The agent proposes a split dispatch instead of over-promising.",
    confidence: 0.98,
    reply: "Hi Narmada Retail Hub — PO NRH-2098 received. We can dispatch 24 Maggi 12-pack cases and all 20 Aashirvaad Atta 5 kg bags on 05 Dec. The remaining 16 Maggi cases are pending replenishment. Total for this dispatch: ₹28,080. Please approve the split reservation.",
    replyEnglish: "PO NRH-2098 received. We can dispatch 24 Maggi cases and all 20 atta bags on 05 Dec; 16 Maggi cases remain pending replenishment. Split reservation approval is required.",
    guard: { status: "passed", detail: "No over-promise detected", checks: ["Shortfall disclosed", "Partial total reconciles", "Requested date preserved", "Approval gate disclosed"] },
    timeline: [
      { time: "16:18:27", label: "PDF received", detail: "2-page PO attached", tone: "muted" },
      { time: "16:18:29", label: "Document parsed", detail: "6 fields · 2 line items", tone: "teal" },
      { time: "16:18:30", label: "Stock checked", detail: "Maggi short by 16", tone: "saffron" },
      { time: "16:18:31", label: "Split proposed", detail: "Guard passed", tone: "teal" },
    ],
    json: { transaction_id: "vf-004", decision: "partial_fill", currency: "INR", requested_total: 39600, fulfillable_total: 28080, language: "en-IN", short: [{ sku: "MAG-12", requested: 40, available: 24 }], guard: "passed" },
  },
  {
    id: "vf-005",
    shortLabel: "Marathi credit hold",
    customer: "Ganesh Wholesale",
    customerCode: "CUS-091",
    language: "Marathi",
    languageCode: "mr-IN",
    inputFormat: "whatsapp",
    inputLabel: "WhatsApp text · 2 msgs",
    sourceName: "whatsapp_thread_091.txt",
    sourcePreview: "आज 25 तेल आणि 10 साबण द्या. उधारी पुढच्या आठवड्यात.",
    receivedAt: "15:05:03",
    orderDate: "03 Dec 2026",
    extracted: { customerName: "Ganesh Wholesale", phone: "+91 97644 81004", currency: "INR", total: 8750, requestedDate: "04 Dec 2026", reference: "WA-091-321" },
    items: [
      { rawReference: "तेल", sku: "SUN-01", name: "Fortune Sunflower Oil 1 L", requestedQty: 25, fulfillableQty: 25, unit: "bottle", unitPrice: 105, amount: 2625, match: match("तेल", "SUN-01", "Fortune Sunflower Oil 1 L", 0.93, "matched", "Customer history + Marathi alias") },
      { rawReference: "साबण", sku: "DOV-04", name: "Dove Bath Soap 4-pack", requestedQty: 10, fulfillableQty: 10, unit: "pack", unitPrice: 612.5, amount: 6125, match: match("साबण", "DOV-04", "Dove Bath Soap 4-pack", 0.86, "matched", "Category alias, customer catalogue narrowed") },
    ],
    rules: [
      { label: "Stock", value: "35 / 35 units", status: "pass", detail: "All requested units are available." },
      { label: "Credit", value: "₹48,200 / ₹45,000", status: "fail", detail: "Outstanding balance already exceeds limit by ₹3,200." },
      { label: "History", value: "3 late payments", status: "fail", detail: "Recent payment behavior requires operator review." },
      { label: "Policy", value: "Do not reserve", status: "fail", detail: "Credit hold blocks a stock reservation until finance clears it." },
    ],
    decision: "hold",
    decisionTitle: "Held by credit policy",
    decisionReason: "Stock is available, but Ganesh Wholesale is over its credit limit and has recent late payments. The agent must not reserve inventory.",
    confidence: 0.93,
    reply: "नमस्कार Ganesh Wholesale — तुमची ऑर्डर ₹8,750 ची मिळाली आहे. सध्या तुमचे खाते क्रेडिट लिमिटपेक्षा ₹3,200 जास्त आहे, त्यामुळे ऑर्डर राखून ठेवता येणार नाही. कृपया फायनान्स टीमकडून मंजुरी किंवा पेमेंट अपडेट पाठवा.",
    replyEnglish: "We received your ₹8,750 order. Your account is ₹3,200 over the credit limit, so inventory cannot be reserved. Please send a finance approval or payment update.",
    guard: { status: "needs_review", detail: "Outbound message held for policy review", checks: ["Marathi preserved", "Credit breach disclosed", "No reservation claim", "Finance escalation included"] },
    timeline: [
      { time: "15:05:03", label: "WhatsApp received", detail: "Marathi order thread grouped", tone: "muted" },
      { time: "15:05:04", label: "Matched", detail: "2 / 2 catalogue references", tone: "teal" },
      { time: "15:05:05", label: "Credit failed", detail: "₹3,200 over limit", tone: "red" },
      { time: "15:05:06", label: "Reservation blocked", detail: "Finance review required", tone: "red" },
    ],
    json: { transaction_id: "vf-005", decision: "hold", currency: "INR", total: 8750, language: "mr-IN", credit: { outstanding: 48200, limit: 45000, over_by: 3200 }, guard: "needs_review" },
  },
];

export const formatLabel: Record<InputFormat, string> = {
  whatsapp: "WhatsApp",
  voice: "Voice note",
  photo: "Photo OCR",
  pdf: "PDF PO",
};

export const decisionLabel: Record<Decision, string> = {
  approved: "Ready",
  partial: "Partial",
  clarify: "Clarify",
  hold: "Held",
};
