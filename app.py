import os
import re
import unicodedata
from datetime import datetime

from flask import Flask, render_template, request, redirect, url_for, flash, session, abort
from flask_sqlalchemy import SQLAlchemy
import markdown as md


BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(BASE_DIR, "blog.db")

app = Flask(__name__)
app.config["SECRET_KEY"] = os.environ.get("SECRET_KEY", "dev-secret-change-me")
app.config["SQLALCHEMY_DATABASE_URI"] = f"sqlite:///{DB_PATH}"
app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False

ADMIN_USERNAME = os.environ.get("ADMIN_USERNAME", "admin")
ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD", "admin")

db = SQLAlchemy(app)


class Post(db.Model):
	id = db.Column(db.Integer, primary_key=True)
	title = db.Column(db.String(200), nullable=False)
	slug = db.Column(db.String(200), unique=True, nullable=False)
	content_md = db.Column(db.Text, nullable=False)
	published = db.Column(db.Boolean, default=True, nullable=False)
	created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)
	updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

	def __repr__(self) -> str:
		return f"<Post id={self.id} slug={self.slug}>"


def slugify(value: str) -> str:
	value = str(value)
	value = unicodedata.normalize("NFKD", value).encode("ascii", "ignore").decode("ascii")
	value = re.sub(r"[^a-zA-Z0-9\s-]", "", value).strip().lower()
	value = re.sub(r"[\s_-]+", "-", value)
	return value


def is_logged_in() -> bool:
	return session.get("is_admin", False) is True


def login_required(fn):
	from functools import wraps
	@wraps(fn)
	def wrapper(*args, **kwargs):
		if not is_logged_in():
			flash("Требуется вход в админку", "warning")
			return redirect(url_for("admin_login", next=request.path))
		return fn(*args, **kwargs)
	return wrapper


def init_db() -> None:
	with app.app_context():
		db.create_all()
		if Post.query.count() == 0:
			sample = Post(
				title="Добро пожаловать в блог",
				slug="dobro-pozhalovat-v-blog",
				content_md=(
					"# Привет!\n\n"
					"Это минималистичный блог на Flask с поддержкой Markdown.\n\n"
					"Отредактируйте или удалите этот пост в админке."
				),
				published=True,
			)
			db.session.add(sample)
			db.session.commit()


# Run DB init at startup (Flask 3.x compatible)
init_db()


# Public routes
@app.get("/")
def index():
	query = Post.query.order_by(Post.created_at.desc())
	if not is_logged_in():
		query = query.filter_by(published=True)
	posts = query.all()
	return render_template("index.html", posts=posts)


@app.get("/post/<string:slug>")
def view_post(slug: str):
	post = Post.query.filter_by(slug=slug).first()
	if post is None:
		abort(404)
	if not post.published and not is_logged_in():
		abort(404)
	html = md.markdown(post.content_md, extensions=["fenced_code", "tables"])
	return render_template("post.html", post=post, html=html)


# Admin routes
@app.route("/admin/login", methods=["GET", "POST"])
def admin_login():
	if request.method == "POST":
		username = request.form.get("username", "").strip()
		password = request.form.get("password", "")
		if username == ADMIN_USERNAME and password == ADMIN_PASSWORD:
			session["is_admin"] = True
			flash("Вы вошли в админку", "success")
			next_url = request.args.get("next")
			return redirect(next_url or url_for("admin_dashboard"))
		flash("Неверные данные", "danger")
	return render_template("admin_login.html")


@app.get("/admin/logout")
@login_required
def admin_logout():
	session.clear()
	flash("Вы вышли из админки", "info")
	return redirect(url_for("index"))


@app.get("/admin")
@login_required
def admin_dashboard():
	posts = Post.query.order_by(Post.created_at.desc()).all()
	return render_template("admin_list.html", posts=posts)


@app.route("/admin/new", methods=["GET", "POST"])
@login_required
def admin_new():
	if request.method == "POST":
		title = request.form.get("title", "").strip()
		slug = request.form.get("slug", "").strip() or slugify(title)
		content_md = request.form.get("content_md", "")
		published = request.form.get("published") == "on"
		if not title:
			flash("Заголовок обязателен", "danger")
			return render_template("admin_edit.html", post=None)
		if Post.query.filter_by(slug=slug).first():
			flash("Слаг уже существует", "danger")
			return render_template("admin_edit.html", post=None)
		post = Post(title=title, slug=slug, content_md=content_md, published=published)
		db.session.add(post)
		db.session.commit()
		flash("Пост создан", "success")
		return redirect(url_for("admin_dashboard"))
	return render_template("admin_edit.html", post=None)


@app.route("/admin/edit/<int:post_id>", methods=["GET", "POST"])
@login_required
def admin_edit(post_id: int):
	post = Post.query.get_or_404(post_id)
	if request.method == "POST":
		title = request.form.get("title", "").strip()
		slug = request.form.get("slug", "").strip() or slugify(title)
		content_md = request.form.get("content_md", "")
		published = request.form.get("published") == "on"
		if not title:
			flash("Заголовок обязателен", "danger")
			return render_template("admin_edit.html", post=post)
		if Post.query.filter(Post.slug == slug, Post.id != post.id).first():
			flash("Слаг уже используется", "danger")
			return render_template("admin_edit.html", post=post)
		post.title = title
		post.slug = slug
		post.content_md = content_md
		post.published = published
		db.session.commit()
		flash("Пост обновлён", "success")
		return redirect(url_for("admin_dashboard"))
	return render_template("admin_edit.html", post=post)


@app.post("/admin/delete/<int:post_id>")
@login_required
def admin_delete(post_id: int):
	post = Post.query.get_or_404(post_id)
	db.session.delete(post)
	db.session.commit()
	flash("Пост удалён", "info")
	return redirect(url_for("admin_dashboard"))


if __name__ == "__main__":
	port = int(os.environ.get("PORT", 8000))
	app.run(host="0.0.0.0", port=port, debug=True)