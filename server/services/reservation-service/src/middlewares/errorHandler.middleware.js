function errorHandler(err, req, res, next) {
  const statusCode = err.statusCode || 500;
  const isUnexpected = statusCode >= 500;
  if (isUnexpected) {
    console.error(`[reservation-service] ${req.method} ${req.originalUrl}`, err);
  }
  res.status(statusCode).json({
    ...(err.expose && { code: err.code }),
    message: isUnexpected && !err.expose ? "Серверийн дотоод алдаа гарлаа." : err.message || "Серверийн дотоод алдаа гарлаа.",
  });
}

module.exports = errorHandler;
