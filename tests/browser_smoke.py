"""Run against a production build with python tests/browser_smoke.py.

Requires Playwright for Python and Chromium. All account and workout requests
are intercepted and use synthetic data. Never sends mutations to Supabase.
"""
import hashlib
import base64
import json
import os
import time
from datetime import date
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile
from playwright.sync_api import sync_playwright, expect

URL = os.getenv("TEST_URL", "http://localhost:3000")
host = os.environ["NEXT_PUBLIC_SUPABASE_URL"].split("//")[1].rstrip("/")
uid = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
user = dict(id=uid, aud="authenticated", role="authenticated", user_metadata={},
            app_metadata={"provider": "email"}, email="test@example.invalid")
def encode(value):
    return base64.urlsafe_b64encode(json.dumps(value).encode()).decode().rstrip("=")
token = ".".join([encode({"alg": "HS256"}), encode({"sub": uid,"exp":int(time.time())+3600}), "test"])
session = dict(access_token=token,refresh_token="test-refresh-token",expires_in=3600,
               expires_at=int(time.time())+3600,token_type="bearer",user=user)
key = "sb-" + host.split(".")[0] + "-auth-token"
workout = dict(id=uid,date=str(date.today()),sets=[dict(weight=42.5,reps=6)],
               feeling="excellent",tags=["Техника"],notes="My заметка")
rows = [workout]
def serve(route):
    req = route.request
    path = req.url.split(host)[-1].split("?")[0]
    result = None
    if path == "/auth/v1/user":
        if req.method == "PUT":
            user["user_metadata"].update(req.post_data_json["data"])
        result = user
    elif path == "/auth/v1/logout":
        result = {}
    elif path == "/rest/v1/workouts":
        from urllib.parse import urlparse, parse_qs
        query = parse_qs(urlparse(req.url).query)
        ids = query.get("id")
        result = [r for r in rows if r["id"] == ids[0].removeprefix("eq.")] if ids else rows
    elif "/rpc/" in path:
        args = req.post_data_json
        if path.endswith("create_workout_v1"):
            rows.append({k.removeprefix("p_"): v for k,v in args.items()})
            return route.abort()  # Commit succeeds, response is lost.
        elif path.endswith("edit_workout_v1"):
            row = next(r for r in rows if r["id"] == args["p_workout_id"])
            row.update({k[2:]: v for k,v in args.items() if k != "p_workout_id"})
        else:
            rows[:] = [r for r in rows if r["id"] != args["p_workout_id"]]
            return route.abort()
    else:
        return route.abort()
    route.fulfill(status=200,json=result if result is not None else {},headers={"access-control-allow-origin":"*"})
def open_session(browser, lang="ru", width=390, signed=True):
    ctx = browser.new_context(locale=lang, viewport={"width":width,"height":844},accept_downloads=True)
    ctx.route("https://"+host+"/**",serve)
    if signed:
        ctx.add_init_script(f"if (!sessionStorage.seeded) {{localStorage.setItem({json.dumps(key)}, {json.dumps(json.dumps(session))}); sessionStorage.seeded='1'}}")
    page = ctx.new_page()
    page.set_default_timeout(6500)
    page.goto(URL)
    return ctx,page

def tab(page,name):
    page.locator("nav").get_by_role("button",name=name,exact=True).click()
def check_size(page):
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert page.evaluate("getComputedStyle(document.documentElement).scrollbarWidth") == "none"

with sync_playwright() as pw, TemporaryDirectory() as directory:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME","/usr/bin/chromium"),args=["--no-sandbox"])
    for system,expected in [("ru","ru"),("en-US","en"),("fr","en")]:
        ctx,page = open_session(browser,system,signed=False)
        expect(page.locator("input[type=email]")).to_be_visible()
        assert page.locator("html").get_attribute("lang") == expected
        ctx.close()
    ctx,page = open_session(browser)
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    tab(page,"Настройки")
    for language in ("English","Русский"):
        page.get_by_role("button",name=language,exact=True).click()
        en = language == "English"
        for theme,color,accent in [("Graphite","#050505","#a8ff35"),("Hero Green","#07120a","#3dff78"),("Hero Mono","#000000","#ffffff")]:
            page.get_by_role("button",name=theme,exact=True).click()
            assert page.locator('meta[name="theme-color"]').get_attribute("content").lower() == color
            installed = page.evaluate("fetch(document.querySelector('link[rel=manifest]').href).then(r=>r.json())")
            assert installed["theme_color"] == color and installed["lang"] == ("en" if en else "ru")
            for width in (320,390,430,1280):
                page.set_viewport_size({"width":width,"height":844})
                for name in (("Home","History","Analytics","Records","Settings") if en else ("Главная","История","Аналитика","Рекорды","Настройки")):
                    tab(page,name)
                    check_size(page)
                    if name in ("Analytics","Аналитика"):
                        expect(page.locator("canvas")).to_have_count(2)
                        actual = page.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--chart-1').trim().toLowerCase()")
                        assert actual == accent or actual == "#fff" and accent == "#ffffff", (theme,actual)
        for fmt in ("PNG","Excel"):
            with page.expect_download() as event:
                page.get_by_role("button",name=("Export " if en else "Экспорт ")+fmt).click()
            path = Path(directory)/event.value.suggested_filename
            event.value.save_as(path)
            if fmt == "Excel":
                sheet = ZipFile(path).read("xl/worksheets/sheet1.xml").decode()
                assert ("42.5" if en else "42,5") in sheet and "My заметка" in sheet
            else:
                assert path.read_bytes().startswith(b"\x89PNG")
    page.get_by_role("button",name="English",exact=True).click()
    page.reload()
    tab(page,"Home")
    expect(page.get_by_text("42.5",exact=True).first).to_be_visible()
    ctx2,p2 = open_session(browser,"ru")
    tab(p2,"Settings")
    expect(p2.get_by_role("button",name="English",exact=True)).to_have_attribute("aria-pressed","true")
    assert p2.locator("html").get_attribute("data-theme") == "mono"
    ctx2.close()
    page.locator("button").filter(has=page.locator("svg.lucide-plus")).click()
    editor=page.get_by_role("dialog")
    for width in (320,390,430,1280):
        page.set_viewport_size({"width":width,"height":844})
        check_size(page)
        bounds=editor.locator("input[type=date]").bounding_box()
        arrow=editor.locator(".date-control svg").bounding_box()
        assert bounds["x"]+bounds["width"]-arrow["x"]-arrow["width"]>=12
        assert editor.evaluate("e=>getComputedStyle(e).scrollbarWidth")=="none"
    editor.locator('input[type=number]').nth(0).fill("100")
    editor.locator('input[type=number]').nth(1).fill("8")
    editor.get_by_role("button",name="Save workout").click()
    expect(editor).to_have_count(0)
    assert abs(rows[-1]["sets"][0]["weight"]-100)<1e-8
    tab(page,"History")
    page.get_by_text("100 kg",exact=True).first.click()
    page.get_by_role("button",name="Edit workout").click()
    editor.locator("textarea").fill("Synthetic note")
    editor.get_by_role("button",name="Save workout").click()
    expect(editor).to_have_count(0)
    assert rows[-1]["notes"]=="Synthetic note"
    page.get_by_role("button",name="Delete workout").click()
    page.get_by_role("dialog").get_by_role("button",name="OK").click()
    expect(page.get_by_text("Synthetic note")).to_have_count(0)
    assert len(rows)==1
    page.evaluate("navigator.serviceWorker.ready")
    page.wait_for_function("!!navigator.serviceWorker.controller")
    ctx.set_offline(True)
    expect(page.get_by_text("Check your internet connection.")).to_be_visible()
    page.reload(wait_until="domcontentloaded")
    expect(page.get_by_text("Check your internet connection.")).to_be_visible()
    for _ in range(3):
        page.get_by_role("button",name="Try again").click()
        assert page.evaluate("document.documentElement.scrollHeight <= innerHeight")
    cold = ctx.new_page()
    cold.goto(URL)
    expect(cold.get_by_text("Check your internet connection.")).to_be_visible()
    cold.close()
    ctx.set_offline(False)
    tab(page,"Settings")
    page.get_by_role("button",name="Sign out").click()
    expect(page.locator("input[type=email]")).to_be_visible()
    assert page.evaluate("localStorage.language")=="en"
    assert not errors, errors
    # Re-enter with a new authenticated session for the same synthetic account.
    ctx.close()
    ctx,page = open_session(browser,"ru")
    tab(page,"Settings")
    expect(page.get_by_role("button",name="English",exact=True)).to_have_attribute("aria-pressed","true")
    manifest = ctx.request.get(URL+"/manifest.json").json()
    for icon in manifest["icons"]:
        data = ctx.request.get(URL+icon["src"]).body()
        assert data.startswith(b'\x89PNG')
        assert int.from_bytes(data[16:20],"big")==int(icon["sizes"].split("x")[0])
        if icon["purpose"]=="maskable":
            assert hashlib.sha256(data).hexdigest()=="7562ea70429902f463062ef186ce50860fd2cef6d5dc0d4330a3b55f3136ab50"
    assert ctx.request.get(URL+"/favicon.ico").body()[:4] == b"\0\0\1\0"
    for http,msg in [(401,"Your session has expired."),(403,"You do not have permission"),(429,"Too many requests"),(500,"The server encountered an error"),(503,"The service is temporarily unavailable"),(400,"The database could not"),(0,"Could not connect to the service")]:
        pattern="**/rest/v1/workouts?*"
        def fail(route):
            code = http
            if not code: return route.abort()
            route.fulfill(status=code,json={"code":"23514","message":"test error"})
        ctx.route(pattern,fail)
        page.reload()
        expect(page.get_by_text(msg,exact=False)).to_be_visible(timeout=25000)
        expect(page.get_by_text("No workouts yet")).to_have_count(0)
        ctx.unroute(pattern,fail)
        page.get_by_role("button",name="Try again").click()
        expect(page.get_by_text("42.5",exact=True).first).to_be_visible()
    ctx.route("**/rest/v1/workouts?*", lambda route: None)
    started=time.monotonic()
    page.reload()
    expect(page.get_by_text("The service did not respond within 10 seconds.",exact=False)).to_be_visible(timeout=16000)
    assert time.monotonic()-started >= 9.9
    browser.close()
print("PASS: system locale, themes, layouts, exports, persistence, CRUD and offline recovery")
