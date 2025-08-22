# Минималистичный блог (Flask + Markdown)

Запуск локально:

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python app.py
```

По умолчанию аккаунт админа: `admin` / `admin`.
Можно задать переменные окружения: `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `SECRET_KEY`.

База данных в файле `blog.db` в корне проекта.