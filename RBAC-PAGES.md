# Role болон page URL

Кодын эх сурвалж: `client/src/App.jsx`, auth болон lounge сервисийн middleware.

Production frontend: https://zahialy-system.vercel.app (хэрэглэгчийн screenshot-аар баталгаажсан).

- Owner login: https://zahialy-system.vercel.app/login
- Admin login: https://zahialy-system.vercel.app/admin/login
- Төлбөр: https://zahialy-system.vercel.app/subscription

Доорх замууд энэ Vercel domain-ийн ард орно. Render gateway нь frontend page URL биш.

## Public — нэвтрэх шаардлагагүй

| Page | URL path |
| --- | --- |
| Нүүр, газрын зураг | `/` |
| Байгууллагууд | `/restaurants-lounges` |
| Байгууллагын дэлгэрэнгүй | `/lounge/:id` |
| Хэрэгцээгээр хайх | `/needs` |
| Бидний тухай | `/about` |
| Холбоо барих | `/contact` |
| Үйлчилгээний нөхцөл | `/terms` |
| Нууцлал | `/privacy` |
| Owner бүртгэл, танилцуулга | `/for-owners` |

## Owner — manager

| Page | URL path |
| --- | --- |
| Нэвтрэх | `/login` |
| Dashboard | `/dashboard` |
| Ширээ | `/tables` |
| Меню | `/menu` |
| Зураг | `/gallery` |
| Ажилтнууд | `/staff` |
| Статистик | `/statistics` |
| Subscription | `/subscription` |
| Checkout → төлбөрийн хуудас | `/checkout` → `/subscription` |

Owner login нь manager бүртгэлээр нэвтэрч `owner` төрлийн token авна. Байгууллагын үйл ажиллагааны API-д approved, active subscription болон ирээдүйн expiry шаардлагатай. Зөвхөн login амжилттай болох нь бүх dashboard API-д хандах эрхийг батлахгүй.

Төлөөгүй, хугацаа дууссан owner нэвтэрч `/subscription` дээр QPay-аар төлнө. Dashboard-ийн зам нээсэн ч төлбөрийн хуудас руу шилжинэ. Checkout товч эрхийн мэдээлэл/төлбөрийн түүх ачаалагдаагүй үед ч харагдана.

Төлбөрийн товч төвд checkout modal нээнэ. Invoice, шалгалтын timer болон давхар хүсэлтийн хамгаалалт component-ийн ref-д хадгалагдана; polling нь үндсэн хуудсыг шинэчлэхгүй. Хаахад polling зогсоно, дахин нээхэд өмнөх pending invoice ашиглана. Баталгаажсан төлбөр modal-ийг хааж, эрхийн мэдээллийг шинэчилнэ.

## Admin — super_admin, staff_admin

| Page | URL path |
| --- | --- |
| Нэвтрэх | `/admin/login` |
| Dashboard | `/admin/dashboard` |
| Байгууллага удирдах | `/admin/organizations` |
| Dashboard руу redirect | `/admin` |

Одоогийн middleware `admin` token type шалгадаг; super_admin болон staff_admin-д зориулсан тусдаа page route байхгүй.

## Waiter, cashier

Database-д `waiter`, `cashier` role байдаг. Одоогийн frontend router-д тэдгээрийн тусдаа login, dashboard page байхгүй. `/waiter`, `/cashier` зэрэг URL хэрэгжээгүй.

## Баталгаажсан backend хаягууд

- Auth: https://zahialy-auth-service.onrender.com
- Gateway: https://zahialy-gateway.onrender.com
- Auth health: https://zahialy-auth-service.onrender.com/health
- Gateway health: https://zahialy-gateway.onrender.com/health

## Gate6 тохиргооны явц

- Хүссэн байгууллагын нэр: `gate6`.
- Хүссэн owner email: `gate6@gmail.com`.
- Production database-д байгууллага #34 болон manager #34 үүсгэсэн.
- Байршил: Бөхийн өргөөний орчим, latitude `47.917861`, longitude `106.935222`.
- Координатын эх сурвалж: https://en.wikipedia.org/wiki/B%C3%B6khiin_%C3%96rg%C3%B6%C3%B6 (ойролцоох туршилтын marker; gate6 бизнесийн баталгаажсан хаяг биш).
- Owner email: `gate6@gmail.com`; client-ийн `/login` хуудсаар нэвтэрнэ.
- Байгууллага approved, subscription active; бусад одоо байгаа байгууллагатай хамт 2027-06-21 UTC хүртэл эрх сунгасан.
- Өмнөх 33 staff/owner login нууц үгийг хүссэн утгаар шинэчилж hash шалгалтаар баталгаажуулсан. Admin бүртгэл 0 байсан.
- Gate2 (#32)-оос 12 ширээ, 12 меню, 4 interior, 4 exterior зураг хуулж дүүргэсэн. Ширээнүүд available төлөвтэй; эх байгууллагын өгөгдөл өөрчлөгдөөгүй.
- Client-ийн default gateway болон Vercel proxy-г `zahialy-gateway.onrender.com` болгон workspace-д зассан, production build амжилттай. Энэ өөрчлөлт deploy хийгдээгүй.
- Socket.IO тасарсан төлөвийг production дээр засагдсан гэж баталгаажуулаагүй; notification service URL болон client production domain шаардлагатай.
- Нууц үг болон database connection string энэ файлд хадгалахгүй.
