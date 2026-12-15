# -*- coding: utf-8 -*-
"""
学生成绩数据分析与可视化系统
Python 标准库实现：HTTP 服务 + 统计分析引擎，零第三方依赖。

启动： python app.py   （监听环境变量 PORT，默认 3000）
"""

import csv
import io
import json
import math
import os
import random
import statistics
import threading
from collections import defaultdict
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse

ROOT = os.path.dirname(os.path.abspath(__file__))
STATIC_DIR = os.path.join(ROOT, "static")
PORT = int(os.environ.get("PORT", "3000"))

TERMS = ["第一次月考", "期中考试", "第二次月考", "期末考试"]
SUBJECTS = ["语文", "数学", "英语", "物理", "化学", "生物"]
CLASSES = ["高三(1)班", "高三(2)班", "高三(3)班"]

SURNAMES = list("王李张刘陈杨黄赵周吴徐孙马朱胡郭何高林罗郑梁谢宋唐许韩冯邓曹彭曾")
GIVEN_NAMES = [
    "伟", "芳", "娜", "敏", "静", "丽", "强", "磊", "军", "洋",
    "勇", "艳", "杰", "娟", "涛", "明", "超", "秀英", "霞", "平",
    "刚", "桂英", "文", "辉", "力", "俊杰", "宇轩", "子涵", "欣怡", "浩然",
]

LOCK = threading.Lock()
CURRENT_DATA = None


# ---------------------------------------------------------------------------
# 示例数据生成
# ---------------------------------------------------------------------------
def generate_sample_data(seed=2026):
    rnd = random.Random(seed)
    used_names = set()
    students = []

    for class_idx, class_name in enumerate(CLASSES):
        for i in range(20):
            while True:
                name = rnd.choice(SURNAMES) + rnd.choice(GIVEN_NAMES)
                if name not in used_names:
                    used_names.add(name)
                    break

            gender = "男" if rnd.random() > 0.46 else "女"
            # 学生整体学力基线，班级之间有轻微差异
            ability = rnd.gauss(0, 1) + (class_idx - 1) * 0.12
            scores = {}

            for term_idx, term in enumerate(TERMS):
                term_scores = {}
                progress = term_idx * 1.2  # 整体随时间小幅进步
                for subject in SUBJECTS:
                    # 不同学科难度略有差别
                    subject_shift = {"数学": -2.5, "物理": -1.5, "化学": 0.5,
                                     "生物": 1.5, "语文": 2.0, "英语": 0.0}[subject]
                    value = 76 + ability * 9 + progress + subject_shift + rnd.gauss(0, 7.5)
                    value = max(32.0, min(100.0, value))
                    term_scores[subject] = round(value, 1)
                scores[term] = term_scores

            students.append({
                "id": "S%03d" % (len(students) + 1),
                "name": name,
                "class": class_name,
                "gender": gender,
                "scores": scores,
            })

    return {
        "terms": list(TERMS),
        "subjects": list(SUBJECTS),
        "students": students,
        "source": "内置示例数据（60 名学生 / 3 个班级 / 6 个学科 / 4 次考试）",
    }


# ---------------------------------------------------------------------------
# 通用统计工具
# ---------------------------------------------------------------------------
def r2(value):
    try:
        return round(float(value), 2)
    except (TypeError, ValueError):
        return 0.0


def safe_mean(values):
    values = [v for v in values if v is not None]
    return r2(statistics.mean(values)) if values else 0.0


def safe_median(values):
    values = [v for v in values if v is not None]
    return r2(statistics.median(values)) if values else 0.0


def safe_stdev(values):
    values = [v for v in values if v is not None]
    return r2(statistics.stdev(values)) if len(values) > 1 else 0.0


def percentile(values, p):
    values = sorted(v for v in values if v is not None)
    if not values:
        return 0.0
    if len(values) == 1:
        return r2(values[0])
    pos = (len(values) - 1) * p
    lo = int(math.floor(pos))
    hi = int(math.ceil(pos))
    if lo == hi:
        return r2(values[lo])
    return r2(values[lo] + (values[hi] - values[lo]) * (pos - lo))


def pass_rate(values):
    values = [v for v in values if v is not None]
    return r2(100.0 * sum(1 for v in values if v >= 60) / len(values)) if values else 0.0


def excellent_rate(values):
    values = [v for v in values if v is not None]
    return r2(100.0 * sum(1 for v in values if v >= 85) / len(values)) if values else 0.0


def all_scores(data):
    result = []
    for student in data["students"]:
        for term in data["terms"]:
            for subject in data["subjects"]:
                value = student.get("scores", {}).get(term, {}).get(subject)
                if value is not None:
                    result.append(float(value))
    return result


def term_scores(data, term, subject=None, students=None):
    values = []
    for student in (students if students is not None else data["students"]):
        term_map = student.get("scores", {}).get(term, {})
        if subject:
            value = term_map.get(subject)
            if value is not None:
                values.append(float(value))
        else:
            values.extend(float(v) for v in term_map.values() if v is not None)
    return values


def student_latest_average(student, data):
    values = term_scores(data, data["terms"][-1], students=[student])
    return safe_mean(values)


def student_overall_average(student, data):
    return safe_mean(all_scores({"students": [student], "terms": data["terms"],
                                 "subjects": data["subjects"]}))


def student_improvement(student, data):
    first = safe_mean(term_scores(data, data["terms"][0], students=[student]))
    last = safe_mean(term_scores(data, data["terms"][-1], students=[student]))
    return r2(last - first)


# ---------------------------------------------------------------------------
# 七大分析模块
# ---------------------------------------------------------------------------
def module_overview(data):
    scores = all_scores(data)
    bins = [(0, 59), (60, 69), (70, 79), (80, 89), (90, 100)]
    histogram = []
    for lo, hi in bins:
        if lo == 0:
            count = sum(1 for v in scores if v <= hi)
        else:
            count = sum(1 for v in scores if lo <= v <= hi)
        histogram.append({"label": "%d-%d" % (lo, hi), "count": count})

    subject_average = []
    for subject in data["subjects"]:
        values = [float(s.get("scores", {}).get(t, {}).get(subject))
                  for s in data["students"] for t in data["terms"]
                  if s.get("scores", {}).get(t, {}).get(subject) is not None]
        subject_average.append({"subject": subject, "average": safe_mean(values),
                                "passRate": pass_rate(values)})

    term_average = []
    for term in data["terms"]:
        values = term_scores(data, term)
        term_average.append({"term": term, "average": safe_mean(values),
                             "passRate": pass_rate(values)})

    latest = term_scores(data, data["terms"][-1])
    return {
        "kpi": {
            "studentCount": len(data["students"]),
            "classCount": len(set(s["class"] for s in data["students"])),
            "subjectCount": len(data["subjects"]),
            "examCount": len(data["terms"]),
            "recordCount": len(scores),
            "overallAverage": safe_mean(scores),
            "latestAverage": safe_mean(latest),
            "passRate": pass_rate(scores),
            "excellentRate": excellent_rate(scores),
            "median": safe_median(scores),
            "stdDev": safe_stdev(scores),
        },
        "histogram": histogram,
        "subjectAverage": subject_average,
        "termAverage": term_average,
    }


def module_subject(data):
    detail = []
    for subject in data["subjects"]:
        values = [float(s.get("scores", {}).get(t, {}).get(subject))
                  for s in data["students"] for t in data["terms"]
                  if s.get("scores", {}).get(t, {}).get(subject) is not None]
        detail.append({
            "subject": subject,
            "average": safe_mean(values),
            "median": safe_median(values),
            "stdDev": safe_stdev(values),
            "min": r2(min(values)) if values else 0.0,
            "max": r2(max(values)) if values else 0.0,
            "q1": percentile(values, 0.25),
            "q3": percentile(values, 0.75),
            "passRate": pass_rate(values),
            "excellentRate": excellent_rate(values),
            "count": len(values),
        })

    latest_term = data["terms"][-1]
    latest_subject_average = [
        {"subject": subject, "average": safe_mean(term_scores(data, latest_term, subject))}
        for subject in data["subjects"]
    ]

    # 学科难度指数：平均分越低、标准差越大，难度越高
    difficulty = []
    for item in detail:
        difficulty.append({
            "subject": item["subject"],
            "index": r2(max(0, min(100, 100 - item["average"] + item["stdDev"] * 1.5))),
        })

    return {
        "detail": detail,
        "latestSubjectAverage": latest_subject_average,
        "difficulty": difficulty,
    }


def module_students(data):
    latest_term = data["terms"][-1]
    first_term = data["terms"][0]
    rows = []
    for student in data["students"]:
        latest_scores = {subject: student.get("scores", {}).get(latest_term, {}).get(subject)
                         for subject in data["subjects"]}
        latest_values = [v for v in latest_scores.values() if v is not None]
        rows.append({
            "id": student["id"],
            "name": student["name"],
            "class": student["class"],
            "gender": student.get("gender", "-"),
            "scores": latest_scores,
            "total": r2(sum(latest_values)),
            "average": safe_mean(latest_values),
            "overallAverage": student_overall_average(student, data),
            "improvement": student_improvement(student, data),
            "passCount": sum(1 for v in latest_values if v >= 60),
        })

    rows.sort(key=lambda x: x["average"], reverse=True)
    for index, row in enumerate(rows, 1):
        row["rank"] = index
    return {"rows": rows, "latestTerm": latest_term, "firstTerm": first_term}


def module_classes(data):
    latest_term = data["terms"][-1]
    class_names = sorted(set(s["class"] for s in data["students"]))
    result = []
    for class_name in class_names:
        members = [s for s in data["students"] if s["class"] == class_name]
        values = term_scores(data, latest_term, students=members)
        subject_averages = [
            {"subject": subject, "average": safe_mean(term_scores(data, latest_term, subject, members))}
            for subject in data["subjects"]
        ]
        result.append({
            "name": class_name,
            "studentCount": len(members),
            "average": safe_mean(values),
            "passRate": pass_rate(values),
            "excellentRate": excellent_rate(values),
            "stdDev": safe_stdev(values),
            "subjectAverages": subject_averages,
        })

    term_trend = []
    for term in data["terms"]:
        entry = {"term": term}
        for class_name in class_names:
            members = [s for s in data["students"] if s["class"] == class_name]
            entry[class_name] = safe_mean(term_scores(data, term, students=members))
        term_trend.append(entry)

    return {"classes": result, "termTrend": term_trend, "classNames": class_names}


def module_ranking(data):
    students_info = module_students(data)["rows"]
    top_students = students_info[:10]

    improving = sorted(students_info, key=lambda x: x["improvement"], reverse=True)[:5]

    champions = []
    latest_term = data["terms"][-1]
    for subject in data["subjects"]:
        best = None
        for student in data["students"]:
            value = student.get("scores", {}).get(latest_term, {}).get(subject)
            if value is None:
                continue
            if best is None or float(value) > best["score"]:
                best = {"name": student["name"], "class": student["class"],
                        "score": float(value), "subject": subject}
        if best:
            best["score"] = r2(best["score"])
            champions.append(best)

    scholarship_count = max(1, int(len(students_info) * 0.1))
    scholarships = students_info[:scholarship_count]

    grade_levels = []
    for label, lower, upper in [("优秀(≥85)", 85, 101), ("良好(75-84)", 75, 85),
                                ("中等(60-74)", 60, 75), ("待提升(<60)", -1, 60)]:
        count = sum(1 for row in students_info if lower <= row["average"] < upper)
        grade_levels.append({"label": label, "count": count})

    return {
        "topStudents": top_students,
        "improving": improving,
        "champions": champions,
        "scholarships": scholarships,
        "scholarshipCount": scholarship_count,
        "gradeLevels": grade_levels,
        "latestTerm": latest_term,
    }


def module_trends(data):
    term_summary = []
    for term in data["terms"]:
        values = term_scores(data, term)
        term_summary.append({
            "term": term,
            "average": safe_mean(values),
            "passRate": pass_rate(values),
            "excellentRate": excellent_rate(values),
            "stdDev": safe_stdev(values),
        })

    subject_trend = []
    for subject in data["subjects"]:
        entry = {"subject": subject}
        for term in data["terms"]:
            entry[term] = safe_mean(term_scores(data, term, subject))
        subject_trend.append(entry)

    # 每名学生历次考试平均分（用于绘制分布变化）
    student_curves = []
    for student in data["students"]:
        student_curves.append({
            "name": student["name"],
            "values": [safe_mean(term_scores(data, term, students=[student]))
                       for term in data["terms"]],
        })

    return {
        "termSummary": term_summary,
        "subjectTrend": subject_trend,
        "studentCurves": student_curves,
    }


def module_data(data):
    preview = []
    latest_term = data["terms"][-1]
    for student in data["students"][:12]:
        preview.append({
            "id": student["id"],
            "name": student["name"],
            "class": student["class"],
            "gender": student.get("gender", "-"),
            "scores": {subject: student.get("scores", {}).get(latest_term, {}).get(subject)
                       for subject in data["subjects"]},
        })
    return {
        "source": data.get("source", "用户上传数据"),
        "terms": data["terms"],
        "subjects": data["subjects"],
        "classes": sorted(set(s["class"] for s in data["students"])),
        "studentCount": len(data["students"]),
        "recordCount": len(all_scores(data)),
        "preview": preview,
    }


def build_analysis(data):
    return {
        "generatedAt": __import__("datetime").datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "raw": {
            "terms": data["terms"],
            "subjects": data["subjects"],
            "students": data["students"],
        },
        "overview": module_overview(data),
        "subject": module_subject(data),
        "students": module_students(data),
        "classes": module_classes(data),
        "ranking": module_ranking(data),
        "trends": module_trends(data),
        "data": module_data(data),
    }


# ---------------------------------------------------------------------------
# 数据导入
# ---------------------------------------------------------------------------
def normalize_dataset(data):
    """校验并规范化上传的数据集。"""
    if not isinstance(data, dict):
        raise ValueError("数据必须是 JSON 对象")
    students = data.get("students")
    if not isinstance(students, list) or not students:
        raise ValueError("未找到学生数据（students）")

    terms = data.get("terms")
    subjects = data.get("subjects")
    if not isinstance(terms, list) or not terms:
        terms = []
        for student in students:
            for term in (student.get("scores") or {}):
                if term not in terms:
                    terms.append(term)
    if not isinstance(subjects, list) or not subjects:
        subjects = []
        for student in students:
            for term_map in (student.get("scores") or {}).values():
                for subject in term_map:
                    if subject not in subjects:
                        subjects.append(subject)
    if not terms or not subjects:
        raise ValueError("未能识别考试或学科信息")

    clean_students = []
    for index, student in enumerate(students):
        name = str(student.get("name") or "学生%d" % (index + 1))
        scores = {}
        raw_scores = student.get("scores") or {}
        for term in terms:
            term_map = raw_scores.get(term) or {}
            clean_map = {}
            for subject in subjects:
                value = term_map.get(subject)
                if value in (None, ""):
                    continue
                try:
                    number = float(value)
                except (TypeError, ValueError):
                    continue
                clean_map[subject] = r2(number)
            scores[term] = clean_map
        clean_students.append({
            "id": str(student.get("id") or "U%03d" % (index + 1)),
            "name": name,
            "class": str(student.get("class") or "未分班"),
            "gender": str(student.get("gender") or "-"),
            "scores": scores,
        })

    if not any(s["scores"][terms[-1]] for s in clean_students):
        raise ValueError("最后一次考试中没有任何有效成绩")

    return {
        "terms": list(terms),
        "subjects": list(subjects),
        "students": clean_students,
        "source": data.get("source") or "用户上传数据",
    }


def parse_csv(text):
    """支持长表与宽表两种 CSV 格式。"""
    text = text.lstrip("\ufeff").strip()
    if not text:
        raise ValueError("CSV 内容为空")
    reader = csv.DictReader(io.StringIO(text))
    fieldnames = [name.strip() for name in (reader.fieldnames or [])]
    if not fieldnames:
        raise ValueError("CSV 缺少表头")
    mapping = {name.strip(): name for name in fieldnames}

    def get(row, *keys):
        for key in keys:
            if key in mapping and row.get(mapping[key]) not in (None, ""):
                return str(row[mapping[key]]).strip()
        return None

    is_long = any(k in mapping for k in ("考试", "科目", "分数", "term", "subject", "score"))
    collected = {}

    if is_long:
        for row in reader:
            name = get(row, "姓名", "学生", "name")
            if not name:
                continue
            class_name = get(row, "班级", "class") or "未分班"
            gender = get(row, "性别", "gender") or "-"
            term = get(row, "考试", "学期", "term", "exam")
            subject = get(row, "科目", "学科", "subject")
            score = get(row, "分数", "成绩", "score", "value")
            if not term or not subject or score is None:
                continue
            key = (name, class_name, gender)
            record = collected.setdefault(key, {})
            record.setdefault(term, {})[subject] = score
    else:
        name_key = next((k for k in ("姓名", "学生", "name") if k in mapping), None)
        if not name_key:
            raise ValueError("CSV 需要包含「姓名」列")
        for row in reader:
            name = get(row, "姓名", "学生", "name")
            if not name:
                continue
            class_name = get(row, "班级", "class") or "未分班"
            gender = get(row, "性别", "gender") or "-"
            record = {}
            for field in fieldnames:
                if field in (mapping[name_key], mapping.get("班级"), mapping.get("性别"),
                             mapping.get("学号"), mapping.get("id")):
                    continue
                value = get(row, field)
                if value is None:
                    continue
                try:
                    float(value)
                except ValueError:
                    continue
                record[field] = value
            if record:
                collected[(name, class_name, gender)] = {"期末考试": record}

    if not collected:
        raise ValueError("未解析到任何成绩记录")

    students = []
    for index, ((name, class_name, gender), scores) in enumerate(collected.items()):
        students.append({
            "id": "U%03d" % (index + 1),
            "name": name,
            "class": class_name,
            "gender": gender,
            "scores": scores,
        })
    return normalize_dataset({
        "students": students,
        "source": "CSV 导入（%d 名学生）" % len(students),
    })


# ---------------------------------------------------------------------------
# HTTP 服务
# ---------------------------------------------------------------------------
class Handler(BaseHTTPRequestHandler):
    server_version = "GradeAnalytics/1.0"

    def log_message(self, fmt, *args):
        pass

    def _send(self, status, body, content_type="application/json; charset=utf-8"):
        if isinstance(body, (dict, list)):
            body = json.dumps(body, ensure_ascii=False).encode("utf-8")
        elif isinstance(body, str):
            body = body.encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.end_headers()
        self.wfile.write(body)

    def _send_file(self, path, content_type):
        try:
            with open(path, "rb") as file:
                body = file.read()
        except OSError:
            self._send(404, {"error": "文件不存在"})
            return
        self._send(200, body, content_type)

    def do_OPTIONS(self):
        self._send(204, b"")

    def do_GET(self):
        parsed = urlparse(self.path)
        path = parsed.path
        if path in ("/", "/index.html"):
            self._send_file(os.path.join(ROOT, "index.html"), "text/html; charset=utf-8")
        elif path == "/api/analysis":
            with LOCK:
                data = CURRENT_DATA
            try:
                self._send(200, build_analysis(data))
            except Exception as exc:
                self._send(500, {"error": "分析失败：%s" % exc})
        elif path == "/api/health":
            self._send(200, {"status": "ok"})
        elif path.startswith("/static/"):
            filename = os.path.basename(path)
            if filename.endswith(".css"):
                content_type = "text/css; charset=utf-8"
            elif filename.endswith(".js"):
                content_type = "application/javascript; charset=utf-8"
            else:
                content_type = "application/octet-stream"
            self._send_file(os.path.join(STATIC_DIR, filename), content_type)
        else:
            self._send(404, {"error": "未找到该路径"})

    def do_POST(self):
        parsed = urlparse(self.path)
        path = parsed.path
        length = int(self.headers.get("Content-Length", "0") or "0")
        raw = self.rfile.read(length) if length else b""
        try:
            payload = json.loads(raw.decode("utf-8")) if raw else {}
        except (ValueError, UnicodeDecodeError):
            self._send(400, {"error": "请求体不是有效的 JSON"})
            return

        if path == "/api/upload":
            try:
                if payload.get("csv"):
                    new_data = parse_csv(str(payload["csv"]))
                elif payload.get("data"):
                    new_data = normalize_dataset(payload["data"])
                else:
                    raise ValueError("请提供 csv 或 data 字段")
                with LOCK:
                    global CURRENT_DATA
                    CURRENT_DATA = new_data
                self._send(200, {
                    "success": True,
                    "message": "导入成功：%d 名学生 / %d 条成绩记录" %
                               (len(new_data["students"]), len(all_scores(new_data))),
                    "source": new_data["source"],
                })
            except Exception as exc:
                self._send(400, {"error": "导入失败：%s" % exc})
        elif path == "/api/reset":
            with LOCK:
                CURRENT_DATA = generate_sample_data()
            self._send(200, {"success": True, "message": "已恢复内置示例数据"})
        else:
            self._send(404, {"error": "未找到该路径"})


def main():
    global CURRENT_DATA
    CURRENT_DATA = generate_sample_data()
    os.makedirs(STATIC_DIR, exist_ok=True)
    server = ThreadingHTTPServer(("0.0.0.0", PORT), Handler)
    print("学生成绩分析系统已启动： http://0.0.0.0:%d" % PORT, flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        server.shutdown()


if __name__ == "__main__":
    main()
