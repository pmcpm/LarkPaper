# 📝 LarkPaper

一键将飞书多维表格中的数学题目转换为 LaTeX 试卷。内置公式清洗，支持教/学双版本 PDF 导出

## 🛠 技术栈

* **前端**: React + TypeScript + Vite + TailwindCSS
* **后端**: Python 3.x + Flask + `lark-oapi` (飞书开放接口)
* **排版引擎**: XeLaTeX (TeX Live / MiKTeX)
  
---

## 📂 核心目录结构说明
```Plaintext
├── backend/                  # Flask 后端目录
│   ├── app.py                # 后端主程序 (提供 API、飞书交互、编译控制)
│   ├── requirements.txt      # 后端 Python 依赖清单
│   └── USTBExam.cls          # 核心 LaTeX 试卷宏包模板 (必须位于此目录供 app.py 调用)
├── front_page/               # React 前端目录
│   ├── src/                  # 前端源码
│   └── package.json          # 前端依赖配置
├── exam_workspace/           # 自动生成的工作区 (运行时生成)
│   ├── figs/                 # 存放从飞书自动下载的题目附图
│   ├── USTBExam.cls          # 运行时动态复制并修改的排版模板
│   └── *.tex / *.pdf         # 生成的排版源码与最终试卷
└── start.bat                 # Windows 一键启动脚本
```

---

## 📦 环境准备 (Prerequisites)

在运行本系统之前，请确保你的电脑上已经安装了以下软件：

1.  **Python 3.8+**: 用于运行后端服务 。
2.  **Node.js 16+**: 用于运行前端开发服务器 。
3.  **TeX 编译环境**: 强烈建议安装 **TeX Live 2023+** 或 **MiKTeX**，并确保系统环境变量中包含 `xelatex` 命令。
4.  **必要字体**: 系统需安装 `SimHei` (黑体) 以支持 LaTeX 模板的中文渲染。

---

## 🚀 一键启动说明
项目提供了` start.bat `脚本用于一键启动前后端 。**但由于默认脚本中使用了特定电脑的 Conda 环境路径，你在首次使用前必须修改它。**

打开根目录下的`start.bat`，找到启动后端服务的命令区域：
```
REM 原始代码：
start "" cmd /k "call E:\anaconda3\Scripts\activate.bat AI_torch && cd /d "%~dp0backend" && python app.py"
```
请根据你自己的 Python 环境将其替换：
- 如果你使用全局系统 Python：
  ```
  start "" cmd /k "cd /d "%~dp0backend" && python app.py"
  ```
- 如果你使用本地 venv 虚拟环境 (推荐)：
  假设你在 `backend `下创建了名为` venv `的虚拟环境：
  ```
  start "" cmd /k "cd /d "%~dp0backend" && call venv\Scripts\activate.bat && python app.py"
  ```
- 如果你使用自己的 Conda 环境：
  将路径替换为你自己的 Anaconda 安装路径和环境名（例如环境叫 `base`）：
  ```
  start "" cmd /k "call X:\你的conda安装路径\Scripts\activate.bat 你的环境名 && cd /d "%~dp0backend" && python app.py"
  ```

修改保存后，直接双击运行 start.bat，系统会自动检查环境 、启动后端 (Port 5000) 、启动前端 (Port 5173) 并自动在浏览器中打开系统 。

---

## ⚙️ 安装与配置指南

### 1. 克隆或下载项目
将本项目的完整代码解压到你的本地目录。请确保根目录下包含 `backend` 和 `front_page` 文件夹，并且 `backend` 目录内包含核心模板文件 `USTBExam.cls`。

### 2. 后端依赖安装
打开终端 (CMD / PowerShell)，进入项目目录下的 `backend` 文件夹：
```bash
cd backend
pip install -r requirements.txt
```

### 3. 前端依赖安装
打开新的终端，进入项目目录下的 front_page 文件夹：

```bash
cd front_page
npm install
```

### 4. 飞书配置相关

#### 4.1. 关于多维表格

向你的协作者发布此表格共同编辑，输入内容时请参考下面的约束，以便正则表达式能够正确处理。

- **表头必须包含的属性：题目、题目类型、考点、答案、解析、点评、解析附图**（必须按照解析的顺序依次上传，否则还需要在前端页面手动调整顺序）。
本项目不会抓取出题人属性列，但其余列名需要保持一致，或者你可以修改后端的```api/fetch-feishu```方法适配你的表格。
目前只支持单选、填空、计算题、综合题4类题型的自动排版，因此飞书表格的题目类型列的单选值域只设置了这4类，填写时需要保证题型的正确对应，否则小标题会乱掉；如果需要支持其他题型，可以修改TeX代码中的`\section`，以及后端`app.py`中的对应逻辑。
- 图中URL红蓝框出的位置分别是前端**数据管理**页需要填写的飞书表格的`BITABLE APP TOKEN`和`BITABLE TABLE ID`。
![alt text](assets/image-1.png)

- 确保多维表格的URL以`/base`开头，`/wiki`开头的表格我也没弄明白怎么调用，建议使用下面的途径创建多维表格，确保以`/base`开头。
![alt text](assets/image.png)

> 关于飞书多维表格的调用细节，参考[官方文档](https://open.feishu.cn/document/docs/bitable-v1/app-table-record/search?appId=cli_a93485e7d1f95cd2)的说明：
> ![alt text](assets/image-2.png)

#### 4.2. 关于飞书应用
飞书多维表格数据的获取依赖于上述多维表格中添加的应用机器人。以下是应用的添加步骤：
- 在[飞书开放者后台](https://open.feishu.cn/app?lang=zh-CN)中，创建企业自建应用
![alt text](assets/image-3.png)

- 为应用**添加应用能力**，选择**机器人**
![alt text](assets/image-4.png)

- 在**权限管理**中，授予必要的**应用身份权限**（如果只是个人使用可以全选）
![alt text](assets/image-5.png)

- 点击创建版本发布后即可。在**凭证与基础信息**中可以查看该应用的`APP ID`和`APP Secret`
![alt text](assets/image-6.png)

- 回到多维表格，将上述应用添加到该表格中。
![alt text](assets/image-7.png)

#### 4.3. 在前端页面填入飞书配置项

依次填入前述的`APP ID`, `APP Secret`, `BITABLE APP TOKEN`, `BITABLE TABLE ID`即可。
![alt text](assets/image-8.png)

#### 4.4. 表格内容格式约束

##### 4.4.1. 一些硬性约束：
- 公式需使用TeX代码书写，行内公式用`$`包裹，行间公式用`$$`包裹。例如：
  
  行内公式示例：
  `对于该极限，我们可以使用常见的等价无穷小替换，即$x\to 0, 1 - \cos x \sim \frac{x^2}{2}.$`
  对于该极限，我们可以使用常见的等价无穷小替换，即$x\to 0, 1 - \cos x \sim \frac{x^2}{2}.$

  行间公式示例：（`$$`编译出来的内容会自动换行，也可以新起一行，渲染效果相同）
  `计算该积分的结果：$$\int_0^1 x \mathrm{d}x = \frac{1}{2}.$$`
  计算该积分的结果：$$\int_0^1 x \mathrm{d}x = \frac{1}{2}.$$

  注意，除了题目选项外，**任何变量**都需要用`$`包裹，建议一些重要公式，或者篇幅较长需要换行的公式采用行间形式`$$`；

- **选择题**的题干末尾不需要书写`()`或`___`。题干末尾需要**换行**，使用形如`A. xxx B. xxx C. xxx D. xxx`的格式输入；**填空题**的题干末尾需要书写3个下划线`___`；题目的答案需要填写在**答案**列中，请勿填写在题目列；

- **解析**中若需要附图，请在对应位置换行后，用`【图x】`来占位，该题目上传附图时需要**按顺序上传**。

##### 4.4.2. 建议遵守的输入格式：（只是为了更规范和好看）
如果协作者不熟悉TeX语法，可以使用其他公式编辑器（如word的公式、AxMath或在线LaTeX编辑器）复制出TeX代码，本项目的正则表达式包含了一些纠正的逻辑（规则较少，后续有待添加）；亦可以**借助LLM帮助生成规范的TeX公式**。但还是建议协作者遵守下面的输入规范：

- 初等函数($\sin,\cos,\ln$等)使用正体，例如`$\sin x$`$\sin x$，而不是`$sin x$`$sin x$；
  
- 自然对数$\mathrm{e}$、微分符号$\mathrm{d}$使用正体，例如`\mathrm{e}^x`$\mathrm{e}^x$，`$\int_0^1 x \mathrm{d}x$`$\int_0^1 x \mathrm{d}x$，而不是`e^x`$e^x$，`$\int_0^1 x dx$`$\int_0^1 x dx$；
  
- 大型符号（如求和$\sum$、积分$\int$、乘积$\prod$）使用`$\displaystyle$`格式更美观. 例如上述的`$\int_0^1 x \mathrm{d}x$`$\int_0^1 x \mathrm{d}x$和`$\displaystyle $\int_0^1 x \mathrm{d}x$`$\displaystyle \int_0^1 x \mathrm{d}x$；以及`$\sum_{n=0}^{+\infty}\frac{1}{n}$`$\sum_{n=0}^{+\infty}\frac{1}{n}$和`$\displaystyle \sum_{n=0}^{\infty}\frac{1}{n}$`$\displaystyle \sum_{n=0}^{\infty}\frac{1}{n}$；

- 单字母变量的向量使用加粗正体`\mathbf{}`，例如计算向量叉积时的行列式：
  $$
\left| \begin{matrix}
	\mathbf{i}&		\mathbf{j}&		\mathbf{k}\\
	\frac{\partial}{\partial x}&		\frac{\partial}{\partial y}&		\frac{\partial}{\partial z}\\
	x&		y&		z\\
\end{matrix} \right|
$$

- 单个公式内存在需要对齐的多行换行，例如：
$$
\begin{aligned}
HS &= \lim_{x\rightarrow 0^+}\exp \left\{ \frac{1}{x}\ln \left[ \frac{\left( 1+x \right) ^{\frac{1}{x}}}{\mathrm{e}} \right] \right\} =\exp \left\{ \lim_{x\rightarrow 0^+}\frac{1}{x}\left[ \frac{\ln \left( 1+x \right)}{x}-1 \right] \right\} =\exp \left\{ \lim_{x\rightarrow 0^+}\frac{\ln \left( 1+x \right) -x}{x^2} \right\} \\
&=\exp \left\{ \lim_{x\rightarrow 0^+}\frac{x-\frac{x^2}{2}+o\left( x^2 \right) -x}{x^2} \right\} =\exp \left\{ \lim_{x\rightarrow 0^+}\left[ -\frac{1}{2}+o\left( 1 \right) \right] \right\} =\mathrm{e}^{-\frac{1}{2}}.
\end{aligned}
$$
请使用`\begin{aligned} ... &= \\ &=`的形式对齐等号及其后面的式子。（如果直接从AxMath中粘贴此类公式，可以放心粘贴，本项目的正则可以修复AxMath和TeX语法冲突的问题）

上述规范建议在飞书表格的问卷填写中给出。（使用行间公式`$$`时可以不添加`\displaystyle`）

## 📗 使用说明
1. 配置好环境和必要依赖后，运行`start.bat`，浏览器自动跳转前端页面。点击右上角**从飞书导入**，等待获取飞书表格中的题目。
![alt text](assets/image-9.png)

1. 支持**拖动行**替换**同一题型内**题目的**顺序**，点击附图缩略图支持更换图片。
![alt text](assets/image-11.png)

1. 调整完毕后点击右上角的**生成试卷**，等待生成TeX代码，完成后会自动跳转到试卷生成页面，等待TeX编译完成后可查看结果。
![alt text](assets/image-12.png)

1. 用户可以在左侧的TeX代码中微调内容；试卷抬头和页脚可以通过上方的参数调整。修改后不会立即生效，需要用户点击TeX代码右侧的**重新生成**按钮。
![alt text](assets/image-13.png)
等待重新编译，重新生成后的试卷如下图所示：
![alt text](assets/image-14.png)

1. 可以一键切换学生版（仅试题）和教师版（试题+解析）。建议在教师版中修改完再切换回学生版。
![alt text](assets/image-15.png)

1. 生成的试卷`.tex`以及`.pdf`文件存放在`./backend/exam_workspace`中。
![alt text](assets/image-16.png)

## To Do List
- [ ] 更宽松的题目格式键入，使用LLM辅助的后处理格式清洗与规范化
- [ ] 支持更个性化的题型设置
- [ ] 支持导入飞书数据后添加解析图片
- [ ] TeX编辑体验向VSCode对齐，例如双击定位、延迟编译
- [ ] 学生版与教师版的切换有时会不成功，需要手动点击PDF预览右上角的刷新按钮
- [ ] 同时修改TeX代码与上方的抬头页眉参数再点击重新生成，TeX修改的内容不能正确更新到PDF预览上，需要切换一次版本再刷新

## 🙏致谢
本项目的LaTeX模板基于腾佬的[USTBExam](https://github.com/htharoldht/USTBExam)重构。