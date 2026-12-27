# AI Assistant & Chat Bot

A multilingual AI workspace for [Obsidian](https://obsidian.md/), bringing chat, writing tools, translation, search, and note formatting into your vault.

دستیار سه‌زبانه هوش مصنوعی برای آبسیدین، با پنل گفتگو، ابزارهای نگارش و ترجمه، جستجو و قالب‌بندی یادداشت‌ها.

**Version:** 8.5.0 · **Author:** MH.Zekavat

[Download the latest release](../../releases/latest)

---

## English

### Main workspace

- **Left sidebar** — Open the assistant chat and tools from the left pane.
- **Central Assistant Hub** — Open the main assistant interface in a modal for access to assistant tools and actions.
- **Editable workflows** — Customize prompts, actions, and sample templates.
- **Right-click menu** — Run available AI actions on notes or selected text from the context menu. Choose which actions appear in settings.
- **Floating chat and search** — Select text to access floating tools. Adjust the toolbar layout and opacity.
- **Comprehensive settings** — Configure language, AI connections, prompts, visible tools, appearance, date formats, and output preferences.

### Features

| Category | Tools |
| --- | --- |
| Chat | Floating chatbot, left-pane chat, Assistant Hub |
| Translation | Translate to Persian, Arabic, or English |
| Writing | Summarize, explain, rewrite, polish, edit structure, formalize tone, and extract key points |
| Text tools | Punctuation and diacritics, Humanize Text, smart titles and hashtags |
| Research | Find sources related to note content |
| Search | Search the current note or the entire vault |
| Prompts | 331+ built-in prompts, custom actions, chained prompts, and inline prompt execution |
| Templates | Import or paste a sample Markdown note and apply its structure to raw text |
| Dates | Insert date and time with configurable Shamsi (Solar Hijri), Gregorian, and Hijri formats |
| Pages | Standard pagination including A4 and A5, with configurable page numbers and dividers |
| Export | Export notes to PDF, Word, HTML, or JPG, and print notes |
| Appearance | Theme presets, numbered layouts, font preferences, and interface customization |
| Connections | OpenAI-compatible, Google Gemini, and Anthropic Claude API formats; saved connection profiles |
| Usage | Daily request, token, and data usage summaries |
| Onboarding | Interactive guided tour |

### Installation

1. Open the [latest release](../../releases/latest).
2. Download `main.js`, `manifest.json`, and `styles.css` from the release assets.
3. In your vault, create the folder `.obsidian/plugins/ai-assistant-chat-bot/`.
4. Copy the three files into that folder.
5. Open Obsidian, go to **Settings → Community plugins**, and enable **AI Assistant & Chat Bot**.

The installed folder should look like this:

```text
Your Vault/
└── .obsidian/
    └── plugins/
        └── ai-assistant-chat-bot/
            ├── main.js
            ├── manifest.json
            └── styles.css
```

The `.obsidian` folder may be hidden in your file manager. The manifest declares a minimum Obsidian version of 0.15.0.

### Getting started

1. Open **Settings → AI Assistant & Chat Bot**.
2. Select a provider preset or enter the API format, base URL, API key, and model name for your provider.
3. Save your settings. You can save connection profiles for later use.
4. Open the Assistant Hub, left sidebar chat, or floating chatbot using the ribbon or command palette.
5. Select text in a note and use the right-click menu or floating toolbar to run an available action.

AI requests use the provider and model you configure. Availability and usage costs depend on that provider.

### Settings overview

- **Language** — Switch the interface and default prompts between English, Persian, and Arabic.
- **AI connections** — Choose the API format, endpoint, model, and temperature. Save and restore connection profiles.
- **Prompts and actions** — Edit prompts, create custom actions, and control context-menu visibility.
- **Selection toolbar** — Configure floating chat and search, layout, and opacity.
- **Templates** — Import a sample Markdown note and customize the template conversion prompt.
- **Output** — Configure callouts, summary headings, hashtags, date formats, pagination, and save locations.
- **Appearance** — Choose themes, layouts, and fonts.
- **Usage** — View daily request, token, and data totals.

### Free API sources and model recommendations

In the connection settings, open **Free Sources** to browse the available providers. Each entry includes guidance on obtaining an API key, information about usage limits, and the models offered by that provider.

1. Choose a provider and click the **+** button. Its connection settings are added to the settings page automatically.
2. Follow the provider's instructions to obtain your own API key from its website, then enter it in the added settings.
3. Click **Suggest Models** to view the models available from the provider. Select a model to apply it directly.
4. Use the recommendations to compare models for your workload, including token consumption and speed.
5. For an AI-assisted recommendation, configure the AI recommendation option with a suitable API key and describe your intended tasks. The assistant can help identify a model that fits your work.

You can save up to **15 API keys**. Free allowances, model availability, and limits may change depending on the provider.
### Updating

Download the three files from a newer release and replace the corresponding files in the plugin folder. Reload Obsidian or disable and re-enable the plugin.

### Troubleshooting

- **Plugin does not appear:** Confirm the folder name and the three file names match the installation instructions.
- **Chat does not respond:** Check that the selected provider, model, endpoint, and API key match your provider's requirements.
- **A right-click action is missing:** Check the action visibility options in plugin settings.
- **Floating tools are missing:** Check the selection toolbar settings and select text in an editable note.

---

## فارسی

### محیط اصلی

- **پنل سمت چپ** — دسترسی به چت و ابزارهای دستیار از نوار کناری.
- **پنل مرکزی دستیار** — بازکردن پنجره اصلی Assistant Hub برای دسترسی به ابزارها و عملیات دستیار.
- **گردش کار قابل ویرایش** — شخصی‌سازی پرامپت‌ها، اکشن‌ها و قالب‌های نمونه.
- **منوی راست‌کلیک** — اجرای ابزارهای موجود روی یادداشت یا متن انتخاب‌شده و تنظیم نمایش اکشن‌ها در منو.
- **چت و جستجوی شناور** — دسترسی هنگام انتخاب متن، همراه با تنظیم چیدمان و شفافیت.
- **تنظیمات جامع** — تنظیم زبان، اتصال به مدل‌ها، پرامپت‌ها، نمایش ابزارها، ظاهر، تاریخ و خروجی.

### امکانات

| دسته | ابزارها |
| --- | --- |
| گفتگو | چت شناور، چت پنل چپ و پنل اصلی دستیار |
| ترجمه | ترجمه به فارسی، عربی و انگلیسی |
| نگارش | خلاصه‌سازی، توضیح، بازنویسی، ویرایش ساختاری، رسمی‌سازی لحن و استخراج نکات کلیدی |
| متن | نشانه‌گذاری، اعراب‌گذاری، طبیعی‌سازی متن، تیتر و هشتگ هوشمند |
| پژوهش | منبع‌یابی مرتبط با محتوای یادداشت |
| جستجو | جستجو در یادداشت جاری یا کل Vault |
| پرامپت | بیش از ۳۳۱ پرامپت داخلی، اکشن سفارشی، پرامپت زنجیره‌ای و اجرای پرامپت درون متن |
| قالب | واردکردن یا چسباندن یادداشت نمونه Markdown و اعمال ساختار آن بر متن خام |
| تاریخ | درج تاریخ و ساعت با قالب‌های قابل تنظیم شمسی، میلادی و قمری |
| صفحه‌بندی | صفحه‌بندی A4 و A5، تنظیم شماره صفحه و جداکننده‌ها |
| خروجی | خروجی PDF، Word، HTML و JPG و چاپ یادداشت |
| ظاهر | پوسته‌ها، چیدمان‌های شماره‌گذاری‌شده و تنظیم فونت |
| اتصال | قالب‌های API سازگار با OpenAI، گوگل Gemini و Anthropic Claude و پروفایل‌های اتصال |
| مصرف | گزارش روزانه تعداد درخواست‌ها، توکن‌ها و حجم داده |
| آموزش | راهنمای تعاملی افزونه |

### نصب دستی

۱. از [آخرین نسخه](../../releases/latest) فایل‌های `main.js`، `manifest.json` و `styles.css` را دانلود کنید.

۲. در Vault پوشه `.obsidian/plugins/ai-assistant-chat-bot/` را بسازید و هر سه فایل را در آن قرار دهید.

۳. در Obsidian به **Settings → Community plugins** بروید و افزونه را فعال کنید.

پوشه `.obsidian` ممکن است در فایل‌منیجر مخفی باشد.

### شروع کار

۱. وارد تنظیمات افزونه شوید و سرویس یا قالب API، آدرس اتصال، کلید API و نام مدل را مطابق سرویس خود وارد کنید.

۲. تنظیمات را ذخیره کنید. برای استفاده مجدد می‌توانید پروفایل اتصال بسازید.

۳. از نوار ابزار یا Command Palette پنل اصلی، چت سمت چپ یا چت شناور را باز کنید.

۴. برای اجرای ابزارها، متن را انتخاب کنید و از منوی راست‌کلیک یا نوار شناور استفاده کنید.

درخواست‌های هوش مصنوعی از طریق سرویس و مدل انتخابی شما انجام می‌شوند. هزینه و دسترسی به سرویس به ارائه‌دهنده بستگی دارد.

### بخش‌های تنظیمات

- **زبان** — تغییر زبان رابط و پرامپت‌های پیش‌فرض به فارسی، انگلیسی یا عربی.
- **اتصال هوش مصنوعی** — تنظیم قالب API، آدرس، مدل و دما و ذخیره یا بازیابی پروفایل‌ها.
- **پرامپت‌ها و اکشن‌ها** — ویرایش پرامپت‌ها، ساخت اکشن سفارشی و تنظیم نمایش در منوی راست‌کلیک.
- **نوار انتخاب متن** — تنظیم چت و جستجوی شناور، چیدمان و شفافیت.
- **قالب نمونه** — واردکردن یادداشت نمونه و ویرایش پرامپت تبدیل قالب.
- **خروجی** — تنظیم کلاوت، عنوان خلاصه، هشتگ، قالب تاریخ، صفحه‌بندی و محل ذخیره.
- **ظاهر** — انتخاب پوسته، چیدمان و فونت.
- **مصرف** — مشاهده گزارش روزانه درخواست، توکن و داده.

### منابع رایگان API و پیشنهاد مدل

در تنظیمات اتصال، بخش **منابع رایگان** را باز کنید. برای هر سرویس، راهنمای دریافت کلید API، اطلاعات میزان مصرف و محدودیت‌ها و مدل‌های ارائه‌شده نمایش داده می‌شود.

۱. سرویس را انتخاب کنید و روی علامت **+** بزنید. تنظیمات اتصال همان سرویس به صفحه تنظیمات افزونه اضافه می‌شود.

۲. طبق راهنمای سرویس، کلید شخصی خود را از وب‌سایت آن دریافت کنید و در تنظیمات اضافه‌شده وارد کنید.

۳. با زدن **پیشنهاد مدل**، مدل‌های ارائه‌شده توسط همان سرویس را ببینید. با انتخاب هر مدل، همان مدل مستقیماً اعمال می‌شود.

۴. پیشنهادها به انتخاب مدل متناسب با نوع استفاده شما کمک می‌کنند و میزان مصرف توکن و سرعت را در نظر می‌گیرند.

۵. برای دریافت پیشنهاد از خود هوش مصنوعی، گزینه پیشنهاد توسط هوش مصنوعی را با کلید API مناسب تنظیم کنید و نوع کارتان را توضیح دهید تا در انتخاب مدل مناسب به شما کمک کند.

امکان ذخیره حداکثر **۱۵ کلید API** وجود دارد. سهمیه رایگان، مدل‌ها و محدودیت‌ها ممکن است با توجه به سرویس تغییر کنند.
### به‌روزرسانی

سه فایل نسخه جدید را در پوشه افزونه جایگزین کنید. سپس Obsidian را دوباره بارگذاری کنید یا افزونه را یک بار غیرفعال و فعال کنید.

### رفع مشکلات رایج

- **افزونه نمایش داده نمی‌شود** — نام پوشه و فایل‌ها را با راهنمای نصب تطبیق دهید.
- **چت پاسخ نمی‌دهد** — تنظیمات سرویس، مدل، آدرس و کلید API را بررسی کنید.
- **اکشن در منوی راست‌کلیک نیست** — گزینه نمایش آن را در تنظیمات افزونه بررسی کنید.
- **نوار شناور دیده نمی‌شود** — تنظیمات نوار شناور را بررسی و در یک یادداشت قابل ویرایش متن را انتخاب کنید.
---

## License

Copyright © 2026 MH.Zekavat. All rights reserved.

Personal, non-commercial use is free. Modification, redistribution, sale, and commercial use require prior written permission. See [LICENSE](LICENSE) for the full terms. Third-party components retain their respective licenses.

## مجوز

استفاده شخصی و غیرتجاری رایگان است. ویرایش، انتشار مجدد، فروش و استفاده تجاری به اجازه کتبی قبلی نیاز دارد. متن کامل در فایل [LICENSE](LICENSE) آمده است.