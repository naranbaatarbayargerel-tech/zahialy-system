# QPay subscription

## Хэрэглэгчийн урсгал

- Landing → Бизнес түншлэл (`/about`) → owner бүртгэл → үйлчилгээний нөхцөл → QPay нэхэмжлэл.
- `/for-owners` бүртгэл мөн `/subscription?checkout=1` рүү session-тэй шилжиж нэхэмжлэл үүсгэнэ.
- Шинэ байгууллага expired, unapproved байна. Нэвтэрч төлбөр төлөх боломжтой; захиалга авах эрхгүй.
- Сарын үнэ сервер дээр тогтмол **50,000 MNT**. Client-ийн amount, planType, periodDays-ийг сервер ашиглахгүй.
- Бодит QPay invoice үүсгэж, QR болон банкны апп холбоос харуулна. Merchant тохиргоогүй бол 503; mock төлбөр байхгүй.
- `/subscription` дээр төлбөрийн товч тусдаа dialog нээнэ. Invoice болон timer ref-д хадгалагдаж, pending шалгалт үндсэн хуудсыг дахин render хийхгүй. Хаахад polling зогсоно; дахин нээхэд pending invoice-ийг дахин ашиглана. Амжилттай төлбөр dialog-ийг хааж, subscription болон header төлөвийг шинэчилнэ.
- Callback болон status polling нь QPay-ийн `/v2/payment/check`-ээр тухайн invoice-ийн PAID, MNT, нийт төлсөн дүнг шалгана.
- Давхар callback нэг төлбөрийг нэг удаа идэвхжүүлнэ. Үлдсэн эрх дээр 1 календарь сар нэмнэ; expired бол баталгаажсан өдрөөс 1 сар.
- Сарын сүүлийн өдөр дараагийн сард байхгүй бол тухайн сарын сүүлийн өдрөөр тооцно.
- Хугацаа дуусмагц reservation create, OTP confirm, owner accept API 402 буцаана. Cron, Socket.IO эсвэл client UI-д найдахгүй.
- Nearby жагсаалтад approved, active, ирээдүйн expiry-тай байгууллага л харагдана. Expired owner `/subscription`-оор дахин төлж эрхээ нээнэ.

## Production өгөгдөл

2026-12-21-нд байсан 34 байгууллагыг approved, active болгож, хамгийн багадаа **2027-06-21 UTC** хүртэл эрх өгсөн. Илүү урт эрхтэй байсан бол богиносгохгүй. Өмнөх төлөв `backups/pre-six-month-grant-*.json`-д хадгалагдсан (Git-д орохгүй).

`server/scripts/grant-existing-six-months.js --apply` нь `_subscription_grants` marker ашигладаг, дахин ажиллуулахад шинэ байгууллагуудад үнэгүй эрх олгохгүй. Автомат deploy/start command-д нэмж болохгүй.

## Render payment сервисийн Environment

```env
QPAY_BASE_URL=https://merchant.qpay.mn
QPAY_CLIENT_ID=<merchant client ID>
QPAY_CLIENT_SECRET=<merchant secret>
QPAY_INVOICE_CODE=<merchant invoice code, нэг удаагийн invoice_id биш>
QPAY_CALLBACK_URL=https://zahialy-payment-service.onrender.com/payments/webhook/qpay
```

Payment, auth, reservation, lounge сервис нэг production DATABASE_URL болон ижил JWT_SECRET ашиглана. Secret утгыг энэ файлд хадгалахгүй.

## Deploy

1. Кодын өөрчлөлтийг review хийгээд GitHub-ийн `main` руу оруулна.
2. Render дээр payment, reservation, lounge, auth сервисүүд шинэ commit-оор deploy болсон эсэхийг шалгана. Шинэ schema migration шаардлагагүй.
3. Vercel client-ийг мөн шинэ commit-оор deploy хийнэ. `VITE_API_URL=/api` болон `/api` rewrite нь `https://zahialy-gateway.onrender.com` руу заана.
4. Gateway-ийн `AUTH_SERVICE_URL`, `LOUNGE_SERVICE_URL`, `RESERVATION_SERVICE_URL`, `PAYMENT_SERVICE_URL` нь бодит zahialy сервисүүд рүү заасан байна.
5. Шинэ owner бүртгэхэд invoice 50,000₮ эсэхийг шалгана. Бодит банкны төлбөр хийсний дараа active болсон, expiry 1 сараар нэмэгдсэн эсэхийг шалгана. Энэ төлбөрийг автомат тест хийхгүй.

## Шалгалт

```powershell
cd server
node --test test/*.test.js
cd ../client
npm run build
npx eslint src/pages/SubscriptionInfo.jsx src/pages/CompanyIntro.jsx src/pages/Login.jsx src/pages/user/About.jsx src/components/Layout.jsx src/utils/api.js
```

Автомат тестүүд QPay хариуг тусгаарлаж шалгадаг. Бодит merchant credential-тай live нэхэмжлэл болон банкны төлбөрийн төгсгөлийн шалгалт deploy-ийн дараа шаардлагатай.

Бүртгэлийн form нээхэд `/health/auth`, `/health/payments` хүсэлтийг зэрэг илгээж сервисүүдийг сэрээнэ. Бүртгэлийн хариунаас session авдаг тул давхар login хүсэлт явуулахгүй. Client-ийн нийт 30 секундын deadline нь fetch болон JSON body-г хамарч, гацсан transport loading-ийг хязгааргүй үлдээхгүй. POST хүсэлтийг автоматаар давтаж бүртгэл, нэхэмжлэл давхар үүсгэхгүй.

QPay token-ийн expiry болон callback шалгах урсгалыг [Merchant V2 албан ёсны заавар](https://developer.qpay.mn/mn/docs/merchant?version=2.0.0)-тай тулгасан. `expires_in` нь Unix timestamp; хүчинтэй token-ийг дахин ашиглаж, 401/403 үед нэг удаа шинэчилнэ.
