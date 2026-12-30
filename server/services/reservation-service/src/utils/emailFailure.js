const REASONS = {
  EMAIL_NOT_CONFIGURED: "имэйлийн тохиргоо дутуу эсвэл буруу байна",
  EMAIL_AUTH_FAILED: "имэйл үйлчилгээ нэвтрэх эрхийг зөвшөөрсөнгүй",
  EMAIL_CONNECTION_FAILED: "имэйл сервертэй холбогдож чадсангүй",
  EMAIL_PROVIDER_LIMIT: "имэйл илгээх хязгаар дүүрсэн байна",
  EMAIL_REJECTED: "имэйл үйлчилгээ захиаг хүлээж авсангүй",
  EMAIL_DELIVERY_FAILED: "тодорхойгүй алдаа гарлаа",
};

const CONNECTION_CODES = new Set([
  "ETIMEDOUT", "ESOCKET", "ECONNECTION", "ECONNREFUSED", "ECONNRESET", "ENETUNREACH", "ENOTFOUND", "EDNS", "ETLS",
]);

function classify(error) {
  const status = error.providerStatus;
  if (status === 401 || status === 403 || error.code === "EAUTH" || error.code === "ENOAUTH") return "EMAIL_AUTH_FAILED";
  if (status === 429) return "EMAIL_PROVIDER_LIMIT";
  if (status >= 400 && status < 500) return "EMAIL_REJECTED";
  if (error.code === "EENVELOPE" || error.code === "EMESSAGE") return "EMAIL_REJECTED";
  if (error.name === "TimeoutError" || CONNECTION_CODES.has(error.code || error.cause?.code)) return "EMAIL_CONNECTION_FAILED";
  if (error.statusCode === 503) return "EMAIL_NOT_CONFIGURED";
  return "EMAIL_DELIVERY_FAILED";
}

// The raw provider error can hold keys and addresses, so it stays in the server
// log. Guests only get a fixed reason and a code the owner can look up.
function emailFailure(error) {
  const code = classify(error);
  return Object.assign(
    new Error(`Баталгаажуулах имэйл илгээж чадсангүй: ${REASONS[code]}. (${code})`),
    { statusCode: 503, code, expose: true },
  );
}

module.exports = emailFailure;
