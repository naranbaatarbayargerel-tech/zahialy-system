# Захиалгын бодит имэйл

## Одоогийн төлөв

- `.env`, `server/.env`: Gmail SMTP, порт 587, STARTTLS тохиргоотой. Credential нэвтрэлт болон зөвшөөрсөн хүлээн авагч руу туршилтын хүргэлт амжилттай.
- Энэ нь компьютерээс хийсэн тест. Render Free дээр SMTP 465/587 хаалттай тул production-д Brevo HTTPS API ашиглана.
- Brevo key-г Git-д орохгүй `server/.env.production.local` файлд хадгалсан. Түлхүүрийг энэ баримт эсвэл source code-д хадгалахгүй.
- Компьютерийн IP-г зөвшөөрсний дараа Brevo HTTPS тестийн захиаг provider амжилттай хүлээн авсан. Production Render outbound IP-ийн зөвшөөрлийг тусад нь тохируулна.

## Brevo

1. API key нь Restricted → Transactional email → All эрхтэй байна. Маркетингийн campaign эрх шаардлагагүй.
2. Settings → Senders, domains, IPs дотор EMAIL_FROM-д ашиглах имэйлийг нэмээд баталгаажуулна.
3. Security → Authorized IPs дотор илгээх серверийн outbound IP-уудыг нэмнэ. Компьютерийн тестийн IP-г Render-ийн IP гэж андуурч болохгүй.
4. Render reservation сервисийн Connect → Outbound хэсгээс outbound IP/range-уудыг харж, Brevo-д зөвшөөрнө.

## Render → reservation сервис → Environment

```env
BREVO_API_KEY=<Brevo API key>
EMAIL_FROM=<Brevo дээр баталгаажсан илгээгчийн имэйл>
OTP_INCLUDE_CODE=false
```

Хэрэв RESEND_API_KEY тохируулсан бол энэ код түүнийг түрүүлж сонгоно. Brevo ашиглахдаа тэр түлхүүрийг хоосолж, сонгосон provider-оо тодорхой байлгана. SMTP_USER/SMTP_PASS нь зөвхөн local эсвэл paid SMTP хэрэглээнд үлдэж болно; Brevo key байгаа үед Gmail SMTP сонгогдохгүй.

Имэйл хүргэлт амжилтгүй бол API 503 буцаана. Кодыг browser-д харуулах, mock OTP-оор үргэлжлүүлэхгүй. Имэйл API хүсэлт 12 секундын timeout-тай.

## Шалгалт

Key болон sender/IP тохиргоог шалгасны дараа эхлээд зөвшөөрсөн хаяг руу нэг test email илгээнэ. Provider хүсэлтийг хүлээн авсан нь Inbox-д хүрснийг батлахгүй; Inbox/Spam болон Brevo Transactional logs-оор давхар баталгаажуулна. Үүний дараа production OTP-г шалгаж, strict delivery кодыг deploy хийнэ.

Эх сурвалж: [Render outbound ports](https://render.com/docs/outbound-connections), [Brevo API keys](https://help.brevo.com/hc/en-us/articles/40159485019794-Create-and-manage-your-API-keys), [Brevo sender setup](https://help.brevo.com/hc/en-us/articles/208836149-Create-a-new-sender-From-name-and-From-email).
