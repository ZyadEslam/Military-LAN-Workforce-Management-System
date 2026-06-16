# نظام إدارة تشغيل المجندين والمعاونين – إصدار الشبكة المحلية

Military LAN Workforce Management System

## المتطلبات

- Node.js 18+
- شبكة محلية (LAN)

## التثبيت

```bash
cd military-lan-system
npm install
npm run setup
```

`npm run setup` ينشئ مستخدم admin افتراضي:
- **اسم المستخدم:** admin
- **كلمة المرور:** admin123

## التشغيل

```bash
npm start
```

الخادم يعمل على المنفذ 8000 ويستمع على `0.0.0.0` لدعم الوصول من الشبكة المحلية.

## الوصول من الشبكة المحلية

1. **معرفة IP الخادم:**
   - Windows: `ipconfig` → ابحث عن IPv4
   - Linux/Mac: `ip addr` أو `ifconfig`

2. **من أي جهاز على الشبكة:**
   ```
   http://SERVER_IP:8000
   ```

مثال: إذا كان IP الخادم `192.168.1.100`:
```
http://192.168.1.100:8000
```

## الأدوار

### الضابط (Admin)
- إدارة المجندين والمعاونين
- الموافقة/الرفض على طلبات الإجازة
- لوحة التحكم والتحليلات
- التقارير والطباعة

### المجند (Soldier)
- عرض الإجازات وتصفيتها حسب الشهر
- تقديم طلب إجازة

## الهيكل

```
military-lan-system/
├── server/
│   ├── server.js
│   ├── socket.js
│   ├── routes/
│   ├── controllers/
│   ├── middleware/
│   ├── utils/
│   ├── data/
│   │   └── data.json
│   └── scripts/
│       └── initAdmin.js
├── public/
│   ├── index.html
│   ├── login.html
│   ├── css/
│   └── js/
└── package.json
```

## مثال data.json

```json
{
  "users": [
    {
      "id": "uuid",
      "username": "admin",
      "passwordHash": "$2a$10$...",
      "role": "admin"
    }
  ],
  "soldiers": [
    {
      "id": "uuid",
      "name": "أحمد محمد",
      "username": "ahmed1",
      "passwordHash": "$2a$10$...",
      "role": "soldier",
      "position": "مجند",
      "conscriptionDate": "2024-01-01",
      "phone": "01234567890",
      "education": "ثانوية عامة",
      "workType": "daily"
    }
  ],
  "assistants": [
    {
      "id": "uuid",
      "name": "محمد",
      "phone": "01555556666",
      "workDays": ["saturday", "sunday", "monday"]
    }
  ],
  "leaveRequests": [],
  "leaves": []
}
```

## قائمة التحقق للاختبار

- [ ] تشغيل `npm install` و `npm run setup`
- [ ] تشغيل `npm start`
- [ ] تسجيل الدخول كـ admin (admin / admin123)
- [ ] إضافة مجند جديد
- [ ] تسجيل الخروج وتسجيل الدخول كمجند
- [ ] تقديم طلب إجازة من المجند
- [ ] تسجيل الدخول كـ admin والموافقة على الطلب
- [ ] التحقق من تحديث لوحة التحكم في الوقت الفعلي
- [ ] طباعة تقرير إجازات شهر
- [ ] إضافة معاون وجدول 3 أيام
- [ ] الوصول من جهاز آخر على الشبكة عبر http://SERVER_IP:3000
