from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
from jinja2 import Template
import os
import re
import subprocess
import time
import requests
from lark_oapi import Client
from lark_oapi.api.bitable.v1 import SearchAppTableRecordRequest, SearchAppTableRecordRequestBody
from lark_oapi.api.drive.v1 import DownloadMediaRequest

app = Flask(__name__)
# 配置 CORS - 允许前端跨域请求
CORS(app, resources={
    r"/api/*": {
        "origins": ["http://localhost:5173", "http://127.0.0.1:5173"],
        "methods": ["GET", "POST", "OPTIONS"],
        "allow_headers": ["Content-Type", "Authorization"],
        "supports_credentials": True,
        "max_age": 3600
    }
})

# 处理 OPTIONS 预检请求
@app.after_request
def after_request(response):
    response.headers.add('Access-Control-Allow-Origin', 'http://localhost:5173')
    response.headers.add('Access-Control-Allow-Headers', 'Content-Type,Authorization')
    response.headers.add('Access-Control-Allow-Methods', 'GET,PUT,POST,DELETE,OPTIONS')
    response.headers.add('Access-Control-Allow-Credentials', 'true')
    return response

# 全局错误处理器 - 确保所有错误都返回 JSON
@app.errorhandler(Exception)
def handle_exception(e):
    """全局异常处理，确保返回 JSON 格式"""
    print("=" * 50)
    print(f"[{time.strftime('%H:%M:%S')}] 捕获到未处理的异常：{str(e)}")
    import traceback
    traceback.print_exc()
    print("=" * 50)
    
    response = jsonify({
        'success': False,
        'error': str(e),
        'type': type(e).__name__
    })
    response.headers['Content-Type'] = 'application/json; charset=utf-8'
    return response, 500

# ================= 配置区 =================
EXAM_CONFIG = {
    "sub_title": "测试用例",
    "year": "2026",
    "semester": "一",
    "course": "微积分 AI",
    "setter": "经管学院讲师团",
    "reviewer": "Midgardsormr",
    "time": "120 分钟",
    "total_score": "100 分"
}

WORKSPACE_DIR = os.path.abspath("./exam_workspace")
FIGS_DIR = os.path.join(WORKSPACE_DIR, "figs")
# ==========================================

class ExamBackend:
    def __init__(self):
        self.client = None
        self.image_counter = 0

    def init_client(self, app_id, app_secret):
        """初始化飞书客户端"""
        self.client = Client.builder() \
            .app_id(app_id) \
            .app_secret(app_secret) \
            .build()

    def prepare_workspace_and_cls(self, exam_config):
        """准备工作空间并同步 cls 模板"""
        if not os.path.exists(FIGS_DIR):
            os.makedirs(FIGS_DIR, exist_ok=True)
        
        original_cls_path = "USTBExam.cls"
        workspace_cls_path = os.path.join(WORKSPACE_DIR, "USTBExam.cls")
        
        if os.path.exists(original_cls_path):
            with open(original_cls_path, "r", encoding="utf-8") as f:
                cls_content = f.read()
            target_str = r"\int_use:N \l__ustbexam_title_year_int 年xxxx大学经济管理学院期末质量检查测试"
            cls_content = cls_content.replace(target_str, exam_config["sub_title"])
            with open(workspace_cls_path, "w", encoding="utf-8") as f:
                f.write(cls_content)
        else:
            print("⚠️ 未找到 USTBExam.cls")

    def _get_text_from_field(self, fields, key):
        """从飞书字段中提取文本"""
        val = fields.get(key, [])
        if isinstance(val, list):
            return "".join([p.get("text", "") for p in val if isinstance(p, dict)])
        elif isinstance(val, str):
            return val
        return ""

    def fetch_feishu_data(self, app_token, table_id):
        """从飞书获取题目数据"""
        request = SearchAppTableRecordRequest.builder() \
            .app_token(app_token) \
            .table_id(table_id) \
            .page_size(50) \
            .request_body(SearchAppTableRecordRequestBody.builder().build()) \
            .build()

        response = self.client.bitable.v1.app_table_record.search(request)
        if not response.success():
            raise Exception(f"获取记录失败：{response.msg}")

        parsed_data = []
        for item in response.data.items:
            fields = item.fields
            
            problem_text = self._get_text_from_field(fields, "题目")
            q_type = fields.get("题目类型", "综合题")
            ans_text = self._get_text_from_field(fields, "答案")
            kaodian_text = self._get_text_from_field(fields, "考点")
            analysis_text = self._get_text_from_field(fields, "解析")
            commentary_text = self._get_text_from_field(fields, "点评")
            
            options = {
                'A': self._get_text_from_field(fields, "选项 A"),
                'B': self._get_text_from_field(fields, "选项 B"),
                'C': self._get_text_from_field(fields, "选项 C"),
                'D': self._get_text_from_field(fields, "选项 D"),
            }

            attachments = fields.get("解析附图", []) or fields.get("解析附图 (注意命名规范)", []) or []
            attachments = list(reversed(attachments))
            unique_image_names = []
            
            for img in attachments:
                file_token = img.get("file_token")
                img_name = f"img_{self.image_counter}.png"
                self.image_counter += 1
                save_path = os.path.join(FIGS_DIR, img_name)
                
                try:
                    dl_req = DownloadMediaRequest.builder().file_token(file_token).build()
                    dl_res = self.client.drive.v1.media.download(dl_req)
                    
                    if dl_res.success():
                        # 参考 test.py 的写法，直接使用 .file.read()
                        with open(save_path, "wb") as f:
                            f.write(dl_res.file.read())
                        unique_image_names.append(img_name)
                        # 打印下载信息以便调试
                        print(f"✓ 下载图片：{img_name}")
                except Exception as e:
                    unique_image_names.append(img_name)
                    print(f"⚠️ 警告：下载图片时出错 file_token={file_token}, 错误：{e}")

            parsed_data.append({
                "id": f"q_{len(parsed_data) + 1}",
                "type": q_type,
                "problem": problem_text,
                "ans": ans_text,
                "kaodian": kaodian_text,
                "analysis": analysis_text,
                "commentary": commentary_text,
                "options": options,
                "images": unique_image_names
            })
            
        return parsed_data

    def _deep_clean_math(self, text):
        """深度清洗公式编辑器内容 - 完全参考 test.py 的实现"""
        if not text:
            return ""

        # 1. 修复自然底数 e 为正体 \mathrm{e}
        def replacer_e(match):
            math_content = match.group(0)
            return re.sub(r'(?<!\\mathrm\{)(?<!\\text\{)(?<![a-zA-Z\\])e(?![a-zA-Z])', r'\\mathrm{e}', math_content)
        
        pattern_math = r'\$\$.*?\$\$|\$.*?\$|\\begin\{[a-zA-Z\*]+\}.*?\\end\{[a-zA-Z\*]+\}'
        text = re.sub(pattern_math, replacer_e, text, flags=re.DOTALL)

        # 2. 修复 AxMath 的多行公式 `\begin{matrix}{l}`
        def matrix_repl(m):
            prefix = m.group(1).strip()
            content = m.group(2)
            lines = re.split(r'\\\\', content)
            new_lines = []
            for i, line in enumerate(lines):
                if not line.strip():
                    continue
                line = line.strip()
                if line.startswith('='):
                    if i == 0 and prefix:
                        new_line = f"{prefix} &= " + line[1:].strip()
                    else:
                        new_line = "&=" + line[1:].strip()
                else:
                    if i == 0 and prefix:
                        new_line = f"{prefix} & " + line
                    else:
                        new_line = "& " + line
                new_lines.append(new_line)
            new_content = " \\\\\n".join(new_lines)
            return f"\\begin{{aligned}}\n{new_content}\n\\end{{aligned}}"
            
        # 贪婪抓取前置变量（如 HS, I, S(x)_{\max}）并剥离 {l}
        text = re.sub(r'([^\n$]*)\\begin\{matrix\}\s*\{l\}(.*?)\\end\{matrix\}', matrix_repl, text, flags=re.DOTALL)

        # 3. 将双竖线/单竖线替换为标准的 LaTeX 伸缩环境
        text = re.sub(r'\\lVert\s*\\begin\{matrix\}(.*?)\\end\{matrix\}\s*\\rVert', r'\\begin{Vmatrix}\1\\end{Vmatrix}', text, flags=re.DOTALL)
        text = re.sub(r'\|\s*\\begin\{matrix\}(.*?)\\end\{matrix\}\s*\|', r'\\begin{vmatrix}\1\\end{vmatrix}', text, flags=re.DOTALL)

        return text

    def _wrap_env(self, text, env_name):
        """包裹 LaTeX 环境"""
        if not text or not str(text).strip():
            return ""
        s = str(text).strip()
        if f"\\begin{{{env_name}}}" in s:
            return s + "\n"
        return f"\\begin{{{env_name}}}\n{s}\n\\end{{{env_name}}}\n"

    def format_questions(self, raw_data):
        """格式化题目数据 - 完全参考 test.py 的正则逻辑"""
        results = {"单选": [], "填空": [], "计算题": [], "综合题": []}
        
        # 全局题号计数器，用于 [[Q_NUM]] 占位符替换
        global_q_num = 1

        for item in raw_data:
            q_type = item.get("type", "综合题")
            
            problem = self._deep_clean_math(item.get("problem", ""))
            analysis = self._deep_clean_math(item.get("analysis", ""))
            kaodian = self._deep_clean_math(item.get("kaodian", ""))
            commentary = self._deep_clean_math(item.get("commentary", ""))
            ans = self._deep_clean_math(item.get("ans", "")).strip()
            images = item.get("images", [])

            # 图片替换函数 - 参考 test.py，使用居中环境和题注
            def replace_img_factory(current_q_num, total_images):
                def replace_img(match):
                    idx_str = match.group(1) if match.group(1) else "1"
                    try:
                        idx = int(idx_str) - 1
                        if 0 <= idx < len(images):
                            img_name = images[idx]
                            suffix = f"-{idx+1}" if total_images > 1 else ""
                            caption = f"第{current_q_num}题图{suffix}"
                            return f"\\begin{{center}}\n\\includegraphics[width=0.45\\linewidth]{{{img_name}}}\\\\\n\\vspace{{0.4em}}\n{{\\small\\heiti {caption}}}\n\\end{{center}}"
                    except Exception:
                        pass
                    return match.group(0)
                return replace_img

            # 处理解析中的图片占位符（【图 1】、[图 1] 等格式）
            if images:
                analysis = re.sub(r'【图\s*(\d+)\s*】|\[图\s*(\d+)\s*\]', replace_img_factory(global_q_num, len(images)), analysis)
                # 如果 analysis 中使用了图片但没有匹配到占位符，追加图片
                if "includegraphics" not in analysis:
                    for i, img in enumerate(images):
                        suffix = f"-{i+1}" if len(images) > 1 else ""
                        caption = f"第{global_q_num}题图{suffix}"
                        analysis += f"\n\n\\begin{{center}}\n\\includegraphics[width=0.45\\linewidth]{{{img}}}\\\\\n\\vspace{{0.4em}}\n{{\\small\\heiti {caption}}}\n\\end{{center}}"

            # 根据不同题型处理 - 完全参考 test.py
            if q_type == "单选":
                # 先尝试从 problem 中提取选项
                opt_pattern = r'A[．.、]\s*(.*?)\s*B[．.、]\s*(.*?)\s*C[．.、]\s*(.*?)\s*D[．.、]\s*(.*)$'
                match = re.search(opt_pattern, problem, flags=re.DOTALL)
                
                extracted_opts = []
                if match:
                    extracted_opts = [match.group(1).strip(), match.group(2).strip(), 
                                     match.group(3).strip(), match.group(4).strip()]
                    problem = problem[:match.start()].strip()
                else:
                    # 否则使用飞书的选项字段
                    opts = item.get("options", {})
                    if any(opts.values()):
                        extracted_opts = [opts.get('A', '').strip(), opts.get('B', '').strip(), 
                                        opts.get('C', '').strip(), opts.get('D', '').strip()]
                
                # 添加答案标记
                if ans:
                    problem += f" \\paren[{ans}]"
                
                # 添加选项环境
                if extracted_opts and any(extracted_opts):
                    problem += "\n\\begin{choices}"
                    for opt in extracted_opts:
                        problem += f"\n  \\item {opt.strip() if opt else ''}"
                    problem += "\n\\end{choices}"

            elif q_type == "填空":
                # 处理填空题答案
                if ans:
                    if re.search(r'_{3,}', problem):
                        # 如果有下划线，替换为\\fillin
                        problem = re.sub(r'_{3,}', lambda m: f" \\fillin[{ans}]", problem, count=1)
                    else:
                        problem += f" \\fillin[{ans}]"

            # 包裹 LaTeX 环境
            formatted_item = {
                "problem": self._wrap_env(problem, "problem"),
                "kaodian": self._wrap_env(kaodian, "kaodian"),
                "analysis": self._wrap_env(analysis, "analysis"),
                "commentary": self._wrap_env(commentary, "commentary")
            }
            results.get(q_type, results["综合题"]).append(formatted_item)
            global_q_num += 1

        return results

    def generate_tex(self, grouped_data, is_teacher, exam_config):
        """生成 TeX 文件"""
        # 生成 filename: year_副标题_试卷/解析版.tex
        year = exam_config.get('year', '2026')
        sub_title = exam_config.get('sub_title', '测试').replace(' ', '_').replace('/', '_')
        version_suffix = '解析版' if is_teacher else '试卷'
        tex_filename = f"{year}_{sub_title}_{version_suffix}.tex"
        pdf_filename = f"{year}_{sub_title}_{version_suffix}.pdf"
        
        # 构建章节内容
        sections_content = ""
        for sec, title in [('单选', '单项选择题'), ('填空', '填空题'), ('计算题', '计算题'), ('综合题', '综合题')]:
            if sec in grouped_data and grouped_data[sec]:
                sections_content += f"\\section{{{title}}}\n"
                for q in grouped_data[sec]:
                    sections_content += q.get("problem", "") + "\n"
                    sections_content += q.get("kaodian", "") + "\n"
                    sections_content += q.get("analysis", "") + "\n"
                    sections_content += q.get("commentary", "") + "\n"
        
        # 直接构建 TeX 内容
        content = f"""\\documentclass{{USTBExam}}
\\usepackage{{fontspec, geometry, graphicx, xcolor}}
\\setCJKmainfont[BoldFont=SimHei]{{SimHei}}
\\geometry{{a4paper, margin=2.5cm, twoside=false}}
\\graphicspath{{ {{figs/}} }}

% --- 环境定义：标题加粗 & QED 控制 ---
\\NewDocumentEnvironment{{kaodian}}{{ O{{}} }}
  {{ \\begin{{solution}}[label-content={{\\color{{cyan}}{{\\heiti\\bfseries 考点}}}}, text-color=cyan, show-qed=false, blank-type=none, #1] }}
  {{ \\end{{solution}} }}

\\NewDocumentEnvironment{{commentary}}{{ O{{}} }}
  {{ \\begin{{solution}}[label-content={{\\color{{magenta}}{{\\heiti\\bfseries 点评}}}}, text-color=magenta, show-qed=false, blank-type=none, #1] }}
  {{ \\end{{solution}} }}

\\RenewDocumentEnvironment{{analysis}}{{ O{{}} }}
  {{ \\begin{{solution}}[label-content={{\\color{{blue}}{{\\heiti\\bfseries 解析}}}}, text-color=blue, show-qed=true, blank-type=none, #1] }}
  {{ \\end{{solution}} }}

\\def\\IsTeacherVersion{{ {1 if is_teacher else 0} }}

\\ifnum\\IsTeacherVersion=1
  \\examsetup{{sealline/show=false, paren/show-answer=true, fillin/show-answer=true, solution/show-solution=show-stay}}
\\else
  \\examsetup{{sealline/show=false, paren/show-answer=false, fillin/show-answer=false, solution/show-solution=hide}}
\\fi

\\ustbexamsetup {{
  title = {{ 
    year={{ {exam_config.get("year", "2026")} }}, 
    semester={{ {exam_config.get("semester", "一")} }},  % 学期
    course={{ {exam_config.get("course", "微积分 AI")} }},  % 课程名 - 确保完整传递
    setter={{ {exam_config.get("setter", "经管学院讲师团")} }}, 
    reviewer={{ {exam_config.get("reviewer", "Midgardsormr")} }}, 
    time={{ {exam_config.get("time", "120 分钟")} }}, 
    total-score={{ {exam_config.get("total_score", "100 分")} }}
  }}
}}

\\begin{{document}}
\\maketitle

{sections_content}
\\end{{document}}
"""
        
        tex_path = os.path.join(WORKSPACE_DIR, tex_filename)
        with open(tex_path, "w", encoding="utf-8") as f:
            f.write(content)
        
        return tex_path, pdf_filename

    def compile_tex(self, tex_path, pdf_filename):
        """编译 TeX 文件"""
        try:
            tex_filename = os.path.basename(tex_path)
            
            subprocess.run(
                ["xelatex", "-interaction=nonstopmode", tex_filename],
                cwd=WORKSPACE_DIR,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                timeout=120
            )
            subprocess.run(
                ["xelatex", "-interaction=nonstopmode", tex_filename],
                cwd=WORKSPACE_DIR,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                timeout=120
            )
            
            # 返回实际的 PDF 文件名
            generated_pdf = tex_filename.replace('.tex', '.pdf')
            
            return True, generated_pdf
        except Exception as e:
            print(f"编译失败：{e}")
            return False, None


backend = ExamBackend()

@app.before_request
def before_request_logging():
    """记录所有请求的日志"""
    if request.path.startswith('/api/'):
        print(f"\n{'='*60}")
        print(f"[{time.strftime('%H:%M:%S')}] 收到请求：{request.method} {request.path}")
        print(f"来源 IP: {request.remote_addr}")
        print(f"请求头：{dict(request.headers)}")
        if request.is_json and request.data:
            print(f"请求体：{request.get_json()}")
        print(f"{'='*60}\n")

@app.route('/api/fetch-feishu', methods=['POST'])
def fetch_feishu():
    """获取飞书数据"""
    print(f"[{time.strftime('%H:%M:%S')}] 开始处理飞书数据请求...")
    try:
        # 确保请求体不为空
        if not request.is_json:
            print("错误：请求不是 JSON 格式")
            error_response = jsonify({
                'success': False,
                'error': '请求必须是 JSON 格式'
            })
            error_response.headers['Content-Type'] = 'application/json; charset=utf-8'
            return error_response, 400
            
        data = request.get_json()
        if not data:
            print("错误：请求体为空")
            error_response = jsonify({
                'success': False,
                'error': '请求体为空'
            })
            error_response.headers['Content-Type'] = 'application/json; charset=utf-8'
            return error_response, 400
        
        print(f"解析成功 - 参数：appId={data.get('appId')}, appToken={data.get('appToken')}, tableId={data.get('tableId')}")
        
        app_id = data.get('appId')
        app_secret = data.get('appSecret')
        app_token = data.get('appToken')
        table_id = data.get('tableId')
        workspace_dir = data.get('workspaceDir', 'exam_workspace')
        
        if not all([app_id, app_secret, app_token, table_id]):
            print("错误：缺少必要的飞书凭证参数")
            return jsonify({
                'success': False,
                'error': '缺少必要的飞书凭证参数 (appId, appSecret, appToken, tableId)'
            }), 400
        
        # 设置工作目录
        global WORKSPACE_DIR, FIGS_DIR
        WORKSPACE_DIR = os.path.abspath(workspace_dir)
        FIGS_DIR = os.path.join(WORKSPACE_DIR, "figs")
        
        print(f"工作目录：{WORKSPACE_DIR}")
        print(f"初始化飞书客户端...")
        backend.init_client(app_id, app_secret)
        
        print(f"准备工作空间...")
        backend.prepare_workspace_and_cls(EXAM_CONFIG)
        
        print(f"开始获取飞书数据...")
        questions = backend.fetch_feishu_data(app_token, table_id)
        print(f"成功获取 {len(questions)} 道题目")
        
        response = jsonify({
            'success': True,
            'questions': questions,
            'count': len(questions)
        })
        response.headers['Content-Type'] = 'application/json; charset=utf-8'
        return response
    except Exception as e:
        error_msg = f"飞书数据获取失败：{str(e)}"
        print(error_msg)
        import traceback
        traceback.print_exc()
        
        # 确保返回 JSON
        error_response = jsonify({
            'success': False,
            'error': str(e)
        })
        error_response.headers['Content-Type'] = 'application/json; charset=utf-8'
        return error_response, 500

@app.route('/api/compile', methods=['POST'])
def compile():
    """编译 TeX 文件"""
    try:
        data = request.json
        exam_config = data.get('examConfig', EXAM_CONFIG)
        is_teacher = data.get('isTeacherVersion', True)
        questions = data.get('questions', [])
        custom_tex_code = data.get('customTexCode', None)  # 获取用户自定义的 Tex 代码
        
        backend.prepare_workspace_and_cls(exam_config)
        
        # 格式化题目数据
        if questions:
            # 转换前端数据格式为后端处理格式
            raw_data = []
            for q in questions:
                raw_data.append({
                    "id": q.get('id', f"q_{len(raw_data)+1}"),
                    "type": q.get('type', '综合题'),
                    "problem": q.get('problem', ''),
                    "ans": q.get('ans', ''),
                    "kaodian": q.get('kaodian', ''),
                    "analysis": q.get('analysis', ''),
                    "commentary": q.get('commentary', ''),
                    "options": q.get('options', {}),
                    "images": q.get('images', [])
                })
            
            grouped_data = backend.format_questions(raw_data)
        else:
            grouped_data = {
                "单选": [],
                "填空": [],
                "计算题": [],
                "综合题": []
            }
        
        # 如果用户提供了自定义 Tex 代码，直接使用
        if custom_tex_code:
            # 保存用户自定义的 Tex 代码
            year = exam_config.get('year', '2026')
            sub_title = exam_config.get('sub_title', '测试').replace(' ', '_').replace('/', '_')
            version_suffix = '解析版' if is_teacher else '试卷'
            tex_filename = f"{year}_{sub_title}_{version_suffix}.tex"
            tex_path = os.path.join(WORKSPACE_DIR, tex_filename)
            
            with open(tex_path, 'w', encoding='utf-8') as f:
                f.write(custom_tex_code)
            
            pdf_filename = tex_filename.replace('.tex', '.pdf')
        else:
            # 否则使用默认方式生成 Tex
            tex_path, pdf_filename = backend.generate_tex(grouped_data, is_teacher, exam_config)
        
        success, compiled_pdf = backend.compile_tex(tex_path, pdf_filename)
        
        if success and compiled_pdf:
            # 读取生成的 TeX 代码
            with open(tex_path, 'r', encoding='utf-8') as f:
                tex_content = f.read()
            
            return jsonify({
                'success': True,
                'message': '编译成功',
                'filename': compiled_pdf,
                'texCode': tex_content
            })
        else:
            return jsonify({
                'success': False,
                'error': '编译失败'
            }), 500
    except Exception as e:
        print(f"编译错误：{e}")
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@app.route('/api/pdf/<filename>')
def get_pdf(filename):
    """获取 PDF 文件"""
    return send_from_directory(WORKSPACE_DIR, filename)

@app.route('/api/image/<filename>')
def get_image(filename):
    """获取图片文件"""
    return send_from_directory(FIGS_DIR, filename)

@app.route('/api/upload-image', methods=['POST'])
def upload_image():
    """上传图片"""
    if 'image' not in request.files:
        return jsonify({'error': '没有图片文件'}), 400
    
    file = request.files['image']
    question_id = request.form.get('questionId', 'unknown')
    image_index = request.form.get('imageIndex', '0')
    
    if file.filename == '':
        return jsonify({'error': '文件名为空'}), 400
    
    # 生成文件名：questionId_img_index_filename.ext
    ext = os.path.splitext(file.filename)[1]
    filename = f"{question_id}_img_{image_index}_{int(time.time())}{ext}"
    
    # 保存图片到 figs 目录
    save_path = os.path.join(FIGS_DIR, filename)
    file.save(save_path)
    
    print(f"✅ 上传图片：{filename}")
    
    return jsonify({'filename': filename})

if __name__ == '__main__':
    print("启动 Flask 后端服务...")
    print("API 地址：http://localhost:5000")
    # 关闭 debug 模式以避免代码重载导致的问题
    app.run(debug=False, host='0.0.0.0', port=5000, threaded=True)
