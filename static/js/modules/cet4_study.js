/**
 * 水豚小窝 · 英语四级（CET-4）冲刺空间
 * static/js/modules/cet4_study.js
 *
 * 完全独立、100% 离线可用的前端学习模块：
 *  1. 内置 180 个 CET-4 高频核心词（学术 / 科技 / 社会 / 经济 / 校园 / 环保 / 健康 / 心理 / 文化 / 职场 / 旅行 / 通用）
 *     启动时从本地静态文件加载完整四级词库，并支持 JSON / CSV 扩展词表。
 *  2. 每日新词目标 + 严格艾宾浩斯遗忘曲线 [1, 2, 4, 7, 15, 30] 天。
 *  3. 三种背词模式：艾宾浩斯闪卡 / Qwerty Learner 键盘跟打 / 四选一快测。
 *  4. 实时查词、生词本与学习阶段筛选。
 *  5. 36 条四级写作与翻译高分好句，支持收藏置顶与个人摘抄。
 *
 * 挂载方式：CapybaraRegistry.registerPage("cet4", initCet4Page)
 * 目标容器：#cet4StudyRoot（不存在时会自动创建页面与侧边导航入口）
 */
(function () {
  "use strict";

  // ==================== 常量与内置词库 ====================

  const CET4_STORAGE_KEY = "capybara_cet4_study_v1";
  const CET4_STAGE_INTERVALS = [1, 2, 4, 7, 15, 30];
  const CET4_MASTERED_STAGE = CET4_STAGE_INTERVALS.length;
  const CET4_MASTERED_REVIEW_DAYS = 90;
  const CET4_DAILY_GOALS = [15, 20, 30, 50, 80, 100];
  const CET4_QUIZ_SIZE = 10;
  const CET4_DICT_PAGE_SIZE = 80;
  const CET4_LULU_IMG = "/static/img/lulu/lulu3d_11_sohu01.webp";

  const CET4_TAG_META = {
    通用: { icon: "🧩", order: 0 },
    学术: { icon: "🎓", order: 1 },
    科技: { icon: "💻", order: 2 },
    社会: { icon: "🏙️", order: 3 },
    经济: { icon: "💰", order: 4 },
    校园: { icon: "🎒", order: 5 },
    环保: { icon: "🌿", order: 6 },
    健康: { icon: "🫀", order: 7 },
    心理: { icon: "🧠", order: 8 },
    文化: { icon: "🎬", order: 9 },
    职场: { icon: "💼", order: 10 },
    旅行: { icon: "✈️", order: 11 },
  };

  const CET4_WORDS = [
    // ---------- 通用高频 24 ----------
    {
      word: "ability",
      phonetic: "/əˈbɪləti/",
      pos: "n.",
      meaning: "能力；才能",
      example: "The ability to stay calm under pressure is essential for success.",
      exampleZh: "在压力下保持冷静的能力对成功至关重要。",
      tag: "通用",
    },
    {
      word: "achieve",
      phonetic: "/əˈtʃiːv/",
      pos: "v.",
      meaning: "实现；取得；达到",
      example: "She worked hard to achieve her goal of studying abroad.",
      exampleZh: "她努力学习，以实现出国留学的目标。",
      tag: "通用",
    },
    {
      word: "adapt",
      phonetic: "/əˈdæpt/",
      pos: "v.",
      meaning: "适应；改编",
      example: "Freshmen need time to adapt to the pace of college life.",
      exampleZh: "新生需要时间来适应大学生活的节奏。",
      tag: "通用",
    },
    {
      word: "adequate",
      phonetic: "/ˈædɪkwət/",
      pos: "adj.",
      meaning: "足够的；适当的",
      example: "Adequate sleep helps students concentrate in class.",
      exampleZh: "充足的睡眠有助于学生在课堂上集中注意力。",
      tag: "通用",
    },
    {
      word: "advantage",
      phonetic: "/ədˈvɑːntɪdʒ/",
      pos: "n.",
      meaning: "优势；有利条件",
      example: "Living on campus has the advantage of saving commuting time.",
      exampleZh: "住校的优势在于能节省通勤时间。",
      tag: "通用",
    },
    {
      word: "affect",
      phonetic: "/əˈfekt/",
      pos: "v.",
      meaning: "影响；使感动",
      example: "The noise outside the library seriously affected my review.",
      exampleZh: "图书馆外的噪音严重影响了我复习。",
      tag: "通用",
    },
    {
      word: "alternative",
      phonetic: "/ɔːlˈtɜːnətɪv/",
      pos: "n./adj.",
      meaning: "替代方案；可供替代的",
      example: "Cycling is a healthy alternative to driving to school.",
      exampleZh: "骑车上学是替代开车的一种健康方式。",
      tag: "通用",
    },
    {
      word: "apparent",
      phonetic: "/əˈpærənt/",
      pos: "adj.",
      meaning: "明显的；表面上的",
      example: "It soon became apparent that the plan needed more time.",
      exampleZh: "很快就明显看出这个计划需要更多时间。",
      tag: "通用",
    },
    {
      word: "available",
      phonetic: "/əˈveɪləbl/",
      pos: "adj.",
      meaning: "可获得的；有空的",
      example: "The online course is available to every student for free.",
      exampleZh: "这门网课对每位学生免费开放。",
      tag: "通用",
    },
    {
      word: "aware",
      phonetic: "/əˈweə(r)/",
      pos: "adj.",
      meaning: "意识到的；知道的",
      example: "More young people are aware of the importance of mental health.",
      exampleZh: "越来越多的年轻人意识到心理健康的重要性。",
      tag: "通用",
    },
    {
      word: "challenge",
      phonetic: "/ˈtʃælɪndʒ/",
      pos: "n./v.",
      meaning: "挑战；质疑",
      example: "Learning to manage time is a challenge for many freshmen.",
      exampleZh: "学会管理时间对许多新生来说是一项挑战。",
      tag: "通用",
    },
    {
      word: "circumstance",
      phonetic: "/ˈsɜːkəmstəns/",
      pos: "n.",
      meaning: "情况；环境",
      example: "Under no circumstances should we give up halfway.",
      exampleZh: "在任何情况下我们都不应半途而废。",
      tag: "通用",
    },
    {
      word: "commit",
      phonetic: "/kəˈmɪt/",
      pos: "v.",
      meaning: "承诺；投入；犯（错误）",
      example: "She committed herself to volunteering at the community center.",
      exampleZh: "她投身于社区中心的志愿服务。",
      tag: "通用",
    },
    {
      word: "complex",
      phonetic: "/ˈkɒmpleks/",
      pos: "adj./n.",
      meaning: "复杂的；综合体",
      example: "The problem is more complex than it first appears.",
      exampleZh: "这个问题比乍看起来更复杂。",
      tag: "通用",
    },
    {
      word: "concern",
      phonetic: "/kənˈsɜːn/",
      pos: "n./v.",
      meaning: "担忧；涉及；关心",
      example: "Air pollution has raised public concern in recent years.",
      exampleZh: "近年来空气污染引起了公众的担忧。",
      tag: "通用",
    },
    {
      word: "consequence",
      phonetic: "/ˈkɒnsɪkwəns/",
      pos: "n.",
      meaning: "结果；后果",
      example: "Every choice we make has a consequence for the environment.",
      exampleZh: "我们做出的每个选择都会对环境产生影响。",
      tag: "通用",
    },
    {
      word: "contribute",
      phonetic: "/kənˈtrɪbjuːt/",
      pos: "v.",
      meaning: "贡献；促成；投稿",
      example: "Regular exercise contributes to both physical and mental health.",
      exampleZh: "规律锻炼有助于身心健康。",
      tag: "通用",
    },
    {
      word: "convince",
      phonetic: "/kənˈvɪns/",
      pos: "v.",
      meaning: "使信服；说服",
      example: "The teacher convinced us that mistakes are part of learning.",
      exampleZh: "老师让我们相信犯错是学习的一部分。",
      tag: "通用",
    },
    {
      word: "crucial",
      phonetic: "/ˈkruːʃl/",
      pos: "adj.",
      meaning: "至关重要的",
      example: "Good communication is crucial to teamwork.",
      exampleZh: "良好的沟通对团队合作至关重要。",
      tag: "通用",
    },
    {
      word: "decline",
      phonetic: "/dɪˈklaɪn/",
      pos: "v./n.",
      meaning: "下降；婉拒",
      example: "The number of road accidents declined last year.",
      exampleZh: "去年道路事故数量有所下降。",
      tag: "通用",
    },
    {
      word: "determine",
      phonetic: "/dɪˈtɜːmɪn/",
      pos: "v.",
      meaning: "决定；查明；决心",
      example: "Your attitude often determines how far you can go.",
      exampleZh: "你的态度往往决定你能走多远。",
      tag: "通用",
    },
    {
      word: "essential",
      phonetic: "/ɪˈsenʃl/",
      pos: "adj.",
      meaning: "必不可少的；本质的",
      example: "It is essential to check your answers before handing in the paper.",
      exampleZh: "交卷前检查答案是必不可少的。",
      tag: "通用",
    },
    {
      word: "eventually",
      phonetic: "/ɪˈventʃuəli/",
      pos: "adv.",
      meaning: "最终；终于",
      example: "After months of practice, he eventually passed the oral test.",
      exampleZh: "经过数月练习，他最终通过了口语考试。",
      tag: "通用",
    },
    {
      word: "familiar",
      phonetic: "/fəˈmɪliə(r)/",
      pos: "adj.",
      meaning: "熟悉的；常见的",
      example: "The song sounds familiar, but I cannot remember its name.",
      exampleZh: "这首歌听起来很熟悉，但我想不起它的名字。",
      tag: "通用",
    },

    // ---------- 学术 18 ----------
    {
      word: "academic",
      phonetic: "/ˌækəˈdemɪk/",
      pos: "adj./n.",
      meaning: "学术的；学者",
      example: "The library provides academic resources for all students.",
      exampleZh: "图书馆为所有学生提供学术资源。",
      tag: "学术",
    },
    {
      word: "analyze",
      phonetic: "/ˈænəlaɪz/",
      pos: "v.",
      meaning: "分析；解析",
      example: "We should analyze the data before drawing any conclusion.",
      exampleZh: "在得出任何结论之前，我们应该先分析数据。",
      tag: "学术",
    },
    {
      word: "approach",
      phonetic: "/əˈprəʊtʃ/",
      pos: "n./v.",
      meaning: "方法；接近",
      example: "A practical approach to learning English is to read every day.",
      exampleZh: "学习英语的一个实用方法是每天阅读。",
      tag: "学术",
    },
    {
      word: "assess",
      phonetic: "/əˈses/",
      pos: "v.",
      meaning: "评估；评定",
      example: "Teachers assess students not only by exams but also by projects.",
      exampleZh: "老师不仅通过考试，还通过项目来评估学生。",
      tag: "学术",
    },
    {
      word: "assume",
      phonetic: "/əˈsjuːm/",
      pos: "v.",
      meaning: "假定；承担",
      example: "Do not assume that a high score means true understanding.",
      exampleZh: "不要想当然地认为高分就意味着真正理解。",
      tag: "学术",
    },
    {
      word: "concept",
      phonetic: "/ˈkɒnsept/",
      pos: "n.",
      meaning: "概念；观念",
      example: "The professor explained the concept with a simple example.",
      exampleZh: "教授用一个简单的例子解释了这个概念。",
      tag: "学术",
    },
    {
      word: "conclude",
      phonetic: "/kənˈkluːd/",
      pos: "v.",
      meaning: "得出结论；结束",
      example: "The study concluded that reading habits affect vocabulary growth.",
      exampleZh: "该研究得出结论：阅读习惯影响词汇量的增长。",
      tag: "学术",
    },
    {
      word: "conduct",
      phonetic: "/kənˈdʌkt/",
      pos: "v./n.",
      meaning: "实施；引导；行为",
      example: "The team conducted a survey among two hundred students.",
      exampleZh: "该团队在两百名学生中开展了一项调查。",
      tag: "学术",
    },
    {
      word: "define",
      phonetic: "/dɪˈfaɪn/",
      pos: "v.",
      meaning: "定义；界定",
      example: "It is difficult to define success in a single sentence.",
      exampleZh: "很难用一句话来定义成功。",
      tag: "学术",
    },
    {
      word: "demonstrate",
      phonetic: "/ˈdemənstreɪt/",
      pos: "v.",
      meaning: "证明；演示",
      example: "The experiment demonstrates how plants respond to light.",
      exampleZh: "这个实验证明了植物如何对光作出反应。",
      tag: "学术",
    },
    {
      word: "evidence",
      phonetic: "/ˈevɪdəns/",
      pos: "n.",
      meaning: "证据；迹象",
      example: "There is little evidence that the method works for everyone.",
      exampleZh: "几乎没有证据表明这种方法对每个人都有效。",
      tag: "学术",
    },
    {
      word: "hypothesis",
      phonetic: "/haɪˈpɒθəsɪs/",
      pos: "n.",
      meaning: "假设；假说",
      example: "The researchers tested their hypothesis with a series of experiments.",
      exampleZh: "研究人员通过一系列实验检验了他们的假设。",
      tag: "学术",
    },
    {
      word: "identify",
      phonetic: "/aɪˈdentɪfaɪ/",
      pos: "v.",
      meaning: "识别；确认",
      example: "The first step is to identify the main problem clearly.",
      exampleZh: "第一步是清楚地找出主要问题。",
      tag: "学术",
    },
    {
      word: "imply",
      phonetic: "/ɪmˈplaɪ/",
      pos: "v.",
      meaning: "暗示；意味着",
      example: "His silence seemed to imply that he disagreed.",
      exampleZh: "他的沉默似乎暗示他并不同意。",
      tag: "学术",
    },
    {
      word: "indicate",
      phonetic: "/ˈɪndɪkeɪt/",
      pos: "v.",
      meaning: "表明；指示",
      example: "The results indicate a clear link between sleep and memory.",
      exampleZh: "结果表明睡眠与记忆之间存在明显联系。",
      tag: "学术",
    },
    {
      word: "interpret",
      phonetic: "/ɪnˈtɜːprɪt/",
      pos: "v.",
      meaning: "解释；口译",
      example: "Different readers may interpret the same poem in different ways.",
      exampleZh: "不同的读者可能对同一首诗有不同的解读。",
      tag: "学术",
    },
    {
      word: "principle",
      phonetic: "/ˈprɪnsəpl/",
      pos: "n.",
      meaning: "原则；原理",
      example: "Academic honesty is a basic principle of university life.",
      exampleZh: "学术诚信是大学生活的基本原则。",
      tag: "学术",
    },
    {
      word: "theory",
      phonetic: "/ˈθɪəri/",
      pos: "n.",
      meaning: "理论；学说",
      example: "The theory sounds reasonable, but it still needs proof.",
      exampleZh: "这个理论听起来合理，但仍需要证据。",
      tag: "学术",
    },

    // ---------- 科技 18 ----------
    {
      word: "algorithm",
      phonetic: "/ˈælɡərɪðəm/",
      pos: "n.",
      meaning: "算法；计算程序",
      example: "The algorithm recommends articles based on your reading habits.",
      exampleZh: "该算法根据你的阅读习惯推荐文章。",
      tag: "科技",
    },
    {
      word: "artificial",
      phonetic: "/ˌɑːtɪˈfɪʃl/",
      pos: "adj.",
      meaning: "人工的；人造的",
      example: "Artificial intelligence is changing the way we learn languages.",
      exampleZh: "人工智能正在改变我们学习语言的方式。",
      tag: "科技",
    },
    {
      word: "automation",
      phonetic: "/ˌɔːtəˈmeɪʃn/",
      pos: "n.",
      meaning: "自动化",
      example: "Automation has greatly improved efficiency in modern factories.",
      exampleZh: "自动化极大地提高了现代工厂的效率。",
      tag: "科技",
    },
    {
      word: "digital",
      phonetic: "/ˈdɪdʒɪtl/",
      pos: "adj.",
      meaning: "数字的；数码的",
      example: "Digital textbooks are lighter and easier to carry around.",
      exampleZh: "电子教材更轻，也更容易携带。",
      tag: "科技",
    },
    {
      word: "device",
      phonetic: "/dɪˈvaɪs/",
      pos: "n.",
      meaning: "设备；装置",
      example: "Please switch off all electronic devices during the exam.",
      exampleZh: "考试期间请关闭所有电子设备。",
      tag: "科技",
    },
    {
      word: "innovation",
      phonetic: "/ˌɪnəˈveɪʃn/",
      pos: "n.",
      meaning: "创新；新事物",
      example: "Innovation is the driving force behind economic growth.",
      exampleZh: "创新是经济增长的驱动力。",
      tag: "科技",
    },
    {
      word: "intelligence",
      phonetic: "/ɪnˈtelɪdʒəns/",
      pos: "n.",
      meaning: "智能；智力；情报",
      example: "The new system uses artificial intelligence to answer questions.",
      exampleZh: "新系统利用人工智能来回答问题。",
      tag: "科技",
    },
    {
      word: "network",
      phonetic: "/ˈnetwɜːk/",
      pos: "n.",
      meaning: "网络；人脉",
      example: "A stable network is necessary for online group discussions.",
      exampleZh: "稳定的网络对于在线小组讨论是必要的。",
      tag: "科技",
    },
    {
      word: "robot",
      phonetic: "/ˈrəʊbɒt/",
      pos: "n.",
      meaning: "机器人",
      example: "A robot can help librarians sort returned books quickly.",
      exampleZh: "机器人可以帮助图书管理员快速整理归还的书籍。",
      tag: "科技",
    },
    {
      word: "software",
      phonetic: "/ˈsɒftweə(r)/",
      pos: "n.",
      meaning: "软件",
      example: "Students can download the software from the campus website.",
      exampleZh: "学生可以从校园网站下载这款软件。",
      tag: "科技",
    },
    {
      word: "technology",
      phonetic: "/tekˈnɒlədʒi/",
      pos: "n.",
      meaning: "技术；科技",
      example: "Technology makes it possible to study anywhere at any time.",
      exampleZh: "科技使随时随地学习成为可能。",
      tag: "科技",
    },
    {
      word: "virtual",
      phonetic: "/ˈvɜːtʃuəl/",
      pos: "adj.",
      meaning: "虚拟的；实际上的",
      example: "The virtual lab allows students to do experiments online.",
      exampleZh: "虚拟实验室让学生可以在线做实验。",
      tag: "科技",
    },
    {
      word: "data",
      phonetic: "/ˈdeɪtə/",
      pos: "n.",
      meaning: "数据；资料",
      example: "The data show that more students prefer online courses.",
      exampleZh: "数据显示更多学生偏爱在线课程。",
      tag: "科技",
    },
    {
      word: "platform",
      phonetic: "/ˈplætfɔːm/",
      pos: "n.",
      meaning: "平台；站台",
      example: "The learning platform offers video lessons and online tests.",
      exampleZh: "这个学习平台提供视频课程和在线测试。",
      tag: "科技",
    },
    {
      word: "efficient",
      phonetic: "/ɪˈfɪʃnt/",
      pos: "adj.",
      meaning: "高效的；效率高的",
      example: "Taking notes by hand can be more efficient than typing everything.",
      exampleZh: "手写笔记可能比把所有内容打出来更高效。",
      tag: "科技",
    },
    {
      word: "generate",
      phonetic: "/ˈdʒenəreɪt/",
      pos: "v.",
      meaning: "产生；生成",
      example: "Solar panels generate clean electricity for the whole building.",
      exampleZh: "太阳能板为整栋楼生产清洁电力。",
      tag: "科技",
    },
    {
      word: "security",
      phonetic: "/sɪˈkjʊərəti/",
      pos: "n.",
      meaning: "安全；保障",
      example: "You should change your password regularly to protect account security.",
      exampleZh: "你应该定期更换密码以保护账户安全。",
      tag: "科技",
    },
    {
      word: "privacy",
      phonetic: "/ˈprɪvəsi/",
      pos: "n.",
      meaning: "隐私；私密",
      example: "Apps should ask for permission before collecting personal privacy.",
      exampleZh: "应用程序在收集个人隐私前应征求许可。",
      tag: "科技",
    },

    // ---------- 社会 16 ----------
    {
      word: "community",
      phonetic: "/kəˈmjuːnəti/",
      pos: "n.",
      meaning: "社区；群体",
      example: "The community organized a clean-up activity last weekend.",
      exampleZh: "该社区上周末组织了一次清洁活动。",
      tag: "社会",
    },
    {
      word: "culture",
      phonetic: "/ˈkʌltʃə(r)/",
      pos: "n.",
      meaning: "文化；文明",
      example: "Learning a language also means understanding its culture.",
      exampleZh: "学习一门语言也意味着理解它的文化。",
      tag: "社会",
    },
    {
      word: "diversity",
      phonetic: "/daɪˈvɜːsəti/",
      pos: "n.",
      meaning: "多样性；差异",
      example: "Cultural diversity makes the campus a more interesting place.",
      exampleZh: "文化多样性让校园变得更有趣。",
      tag: "社会",
    },
    {
      word: "generation",
      phonetic: "/ˌdʒenəˈreɪʃn/",
      pos: "n.",
      meaning: "一代人；产生",
      example: "The younger generation is more willing to try new careers.",
      exampleZh: "年轻一代更愿意尝试新的职业。",
      tag: "社会",
    },
    {
      word: "individual",
      phonetic: "/ˌɪndɪˈvɪdʒuəl/",
      pos: "n./adj.",
      meaning: "个人；个别的",
      example: "Each individual can make a difference by reducing waste.",
      exampleZh: "每个人都能通过减少浪费带来改变。",
      tag: "社会",
    },
    {
      word: "inequality",
      phonetic: "/ˌɪnɪˈkwɒləti/",
      pos: "n.",
      meaning: "不平等；不均等",
      example: "Education is a powerful tool for reducing social inequality.",
      exampleZh: "教育是减少社会不平等的有力工具。",
      tag: "社会",
    },
    {
      word: "influence",
      phonetic: "/ˈɪnfluəns/",
      pos: "n./v.",
      meaning: "影响；影响力",
      example: "Social media has a strong influence on young people's choices.",
      exampleZh: "社交媒体对年轻人的选择有很大影响。",
      tag: "社会",
    },
    {
      word: "issue",
      phonetic: "/ˈɪʃuː/",
      pos: "n./v.",
      meaning: "问题；议题；发布",
      example: "Housing prices have become a serious issue in big cities.",
      exampleZh: "房价已成为大城市的一个严重问题。",
      tag: "社会",
    },
    {
      word: "policy",
      phonetic: "/ˈpɒləsi/",
      pos: "n.",
      meaning: "政策；方针",
      example: "The new policy encourages companies to hire fresh graduates.",
      exampleZh: "新政策鼓励企业聘用应届毕业生。",
      tag: "社会",
    },
    {
      word: "population",
      phonetic: "/ˌpɒpjuˈleɪʃn/",
      pos: "n.",
      meaning: "人口；种群",
      example: "The city's population has doubled over the past twenty years.",
      exampleZh: "这座城市的人口在过去二十年里翻了一番。",
      tag: "社会",
    },
    {
      word: "poverty",
      phonetic: "/ˈpɒvəti/",
      pos: "n.",
      meaning: "贫困；贫穷",
      example: "Micro-loans have helped many families escape poverty.",
      exampleZh: "小额贷款帮助许多家庭摆脱了贫困。",
      tag: "社会",
    },
    {
      word: "rural",
      phonetic: "/ˈrʊərəl/",
      pos: "adj.",
      meaning: "农村的；乡村的",
      example: "Online education brings better resources to rural schools.",
      exampleZh: "在线教育为农村学校带来更好的资源。",
      tag: "社会",
    },
    {
      word: "urban",
      phonetic: "/ˈɜːbən/",
      pos: "adj.",
      meaning: "城市的；都市的",
      example: "Urban life is convenient, but it can also be stressful.",
      exampleZh: "城市生活很方便，但也可能压力很大。",
      tag: "社会",
    },
    {
      word: "society",
      phonetic: "/səˈsaɪəti/",
      pos: "n.",
      meaning: "社会；社团",
      example: "A harmonious society depends on mutual respect.",
      exampleZh: "和谐社会有赖于相互尊重。",
      tag: "社会",
    },
    {
      word: "tradition",
      phonetic: "/trəˈdɪʃn/",
      pos: "n.",
      meaning: "传统；惯例",
      example: "It is a tradition for the whole family to have dinner together.",
      exampleZh: "全家人一起吃晚饭是一个传统。",
      tag: "社会",
    },
    {
      word: "volunteer",
      phonetic: "/ˌvɒlənˈtɪə(r)/",
      pos: "n./v.",
      meaning: "志愿者；自愿做",
      example: "Many students volunteer to teach children in nearby villages.",
      exampleZh: "许多学生自愿到附近村庄教孩子们。",
      tag: "社会",
    },

    // ---------- 经济 16 ----------
    {
      word: "afford",
      phonetic: "/əˈfɔːd/",
      pos: "v.",
      meaning: "负担得起；提供",
      example: "Some students cannot afford to live in the city center.",
      exampleZh: "有些学生负担不起住在市中心的费用。",
      tag: "经济",
    },
    {
      word: "budget",
      phonetic: "/ˈbʌdʒɪt/",
      pos: "n./v.",
      meaning: "预算；编制预算",
      example: "Making a monthly budget helps me control unnecessary spending.",
      exampleZh: "制定每月预算帮助我控制不必要的开支。",
      tag: "经济",
    },
    {
      word: "consume",
      phonetic: "/kənˈsjuːm/",
      pos: "v.",
      meaning: "消耗；消费",
      example: "Air conditioners consume a large amount of electricity in summer.",
      exampleZh: "夏天空调消耗大量电力。",
      tag: "经济",
    },
    {
      word: "economy",
      phonetic: "/ɪˈkɒnəmi/",
      pos: "n.",
      meaning: "经济；节约",
      example: "Tourism plays an important role in the local economy.",
      exampleZh: "旅游业在当地经济中发挥着重要作用。",
      tag: "经济",
    },
    {
      word: "employ",
      phonetic: "/ɪmˈplɔɪ/",
      pos: "v.",
      meaning: "雇用；使用",
      example: "The company plans to employ more graduates this year.",
      exampleZh: "公司计划今年雇用更多毕业生。",
      tag: "经济",
    },
    {
      word: "enterprise",
      phonetic: "/ˈentəpraɪz/",
      pos: "n.",
      meaning: "企业；事业",
      example: "Small enterprises are an important source of job opportunities.",
      exampleZh: "小企业是就业机会的重要来源。",
      tag: "经济",
    },
    {
      word: "finance",
      phonetic: "/ˈfaɪnæns/",
      pos: "n./v.",
      meaning: "金融；资助",
      example: "The university finances several student research projects.",
      exampleZh: "学校资助了多个学生研究项目。",
      tag: "经济",
    },
    {
      word: "income",
      phonetic: "/ˈɪnkʌm/",
      pos: "n.",
      meaning: "收入；所得",
      example: "Many students earn extra income through part-time jobs.",
      exampleZh: "许多学生通过兼职赚取额外收入。",
      tag: "经济",
    },
    {
      word: "industry",
      phonetic: "/ˈɪndəstri/",
      pos: "n.",
      meaning: "工业；行业",
      example: "The film industry has created thousands of jobs in the city.",
      exampleZh: "电影产业在这座城市创造了数千个就业岗位。",
      tag: "经济",
    },
    {
      word: "invest",
      phonetic: "/ɪnˈvest/",
      pos: "v.",
      meaning: "投资；投入",
      example: "It is wise to invest time in learning a useful skill.",
      exampleZh: "把时间投入到学习一项实用技能上是明智的。",
      tag: "经济",
    },
    {
      word: "market",
      phonetic: "/ˈmɑːkɪt/",
      pos: "n./v.",
      meaning: "市场；营销",
      example: "The company is trying to enter the overseas market.",
      exampleZh: "该公司正努力进入海外市场。",
      tag: "经济",
    },
    {
      word: "profit",
      phonetic: "/ˈprɒfɪt/",
      pos: "n./v.",
      meaning: "利润；获益",
      example: "The bookstore uses part of its profit to support poor students.",
      exampleZh: "这家书店用部分利润资助贫困学生。",
      tag: "经济",
    },
    {
      word: "purchase",
      phonetic: "/ˈpɜːtʃəs/",
      pos: "v./n.",
      meaning: "购买；采购",
      example: "Think twice before you purchase something you do not really need.",
      exampleZh: "购买并不真正需要的东西前要三思。",
      tag: "经济",
    },
    {
      word: "recession",
      phonetic: "/rɪˈseʃn/",
      pos: "n.",
      meaning: "经济衰退；不景气",
      example: "During the recession, many young people found it hard to get jobs.",
      exampleZh: "经济衰退期间，许多年轻人发现很难找到工作。",
      tag: "经济",
    },
    {
      word: "resource",
      phonetic: "/rɪˈsɔːs/",
      pos: "n.",
      meaning: "资源；财力",
      example: "We should make full use of limited water resources.",
      exampleZh: "我们应该充分利用有限的水资源。",
      tag: "经济",
    },
    {
      word: "salary",
      phonetic: "/ˈsæləri/",
      pos: "n.",
      meaning: "薪水；工资",
      example: "He accepted a lower salary in exchange for more free time.",
      exampleZh: "他接受了较低的薪水，以换取更多空闲时间。",
      tag: "经济",
    },

    // ---------- 校园 18 ----------
    {
      word: "assignment",
      phonetic: "/əˈsaɪnmənt/",
      pos: "n.",
      meaning: "作业；任务",
      example: "The writing assignment is due at the end of this week.",
      exampleZh: "这篇写作作业本周五截止。",
      tag: "校园",
    },
    {
      word: "attend",
      phonetic: "/əˈtend/",
      pos: "v.",
      meaning: "出席；参加；照料",
      example: "All students are required to attend the opening ceremony.",
      exampleZh: "所有学生都必须参加开学典礼。",
      tag: "校园",
    },
    {
      word: "campus",
      phonetic: "/ˈkæmpəs/",
      pos: "n.",
      meaning: "校园；校区",
      example: "The new library is located in the center of the campus.",
      exampleZh: "新图书馆位于校园中心。",
      tag: "校园",
    },
    {
      word: "deadline",
      phonetic: "/ˈdedlaɪn/",
      pos: "n.",
      meaning: "截止日期；最后期限",
      example: "I stayed up late to meet the deadline for my paper.",
      exampleZh: "我熬夜赶在截止日期前完成了论文。",
      tag: "校园",
    },
    {
      word: "dormitory",
      phonetic: "/ˈdɔːmətri/",
      pos: "n.",
      meaning: "宿舍；学生宿舍",
      example: "The dormitory is quiet after eleven o'clock at night.",
      exampleZh: "晚上十一点后宿舍很安静。",
      tag: "校园",
    },
    {
      word: "elective",
      phonetic: "/ɪˈlektɪv/",
      pos: "n./adj.",
      meaning: "选修课；选举的",
      example: "I chose photography as my elective this semester.",
      exampleZh: "这学期我选修了摄影课。",
      tag: "校园",
    },
    {
      word: "examination",
      phonetic: "/ɪɡˌzæmɪˈneɪʃn/",
      pos: "n.",
      meaning: "考试；检查",
      example: "The final examination will cover all ten chapters.",
      exampleZh: "期末考试将涵盖全部十章内容。",
      tag: "校园",
    },
    {
      word: "faculty",
      phonetic: "/ˈfæklti/",
      pos: "n.",
      meaning: "全体教员；学院",
      example: "Students can ask the faculty for help during office hours.",
      exampleZh: "学生可以在办公时间向老师求助。",
      tag: "校园",
    },
    {
      word: "freshman",
      phonetic: "/ˈfreʃmən/",
      pos: "n.",
      meaning: "大一新生",
      example: "Every freshman is paired with a senior student as a mentor.",
      exampleZh: "每位大一新生都会与一位学长或学姐结对。",
      tag: "校园",
    },
    {
      word: "graduate",
      phonetic: "/ˈɡrædʒuət/",
      pos: "n./v.",
      meaning: "毕业生；毕业",
      example: "She hopes to graduate with honors next summer.",
      exampleZh: "她希望明年夏天以优异成绩毕业。",
      tag: "校园",
    },
    {
      word: "lecture",
      phonetic: "/ˈlektʃə(r)/",
      pos: "n./v.",
      meaning: "讲座；讲课",
      example: "The lecture on climate change attracted a large audience.",
      exampleZh: "这场关于气候变化的讲座吸引了很多听众。",
      tag: "校园",
    },
    {
      word: "library",
      phonetic: "/ˈlaɪbrəri/",
      pos: "n.",
      meaning: "图书馆；藏书",
      example: "The library extends its opening hours during the exam week.",
      exampleZh: "考试周期间图书馆延长开放时间。",
      tag: "校园",
    },
    {
      word: "major",
      phonetic: "/ˈmeɪdʒə(r)/",
      pos: "n./adj.",
      meaning: "专业；主要的",
      example: "Her major is computer science, but she also loves literature.",
      exampleZh: "她的专业是计算机科学，但她也热爱文学。",
      tag: "校园",
    },
    {
      word: "presentation",
      phonetic: "/ˌpreznˈteɪʃn/",
      pos: "n.",
      meaning: "演示；报告；陈述",
      example: "Our group will give a presentation on renewable energy.",
      exampleZh: "我们小组将做一个关于可再生能源的展示。",
      tag: "校园",
    },
    {
      word: "professor",
      phonetic: "/prəˈfesə(r)/",
      pos: "n.",
      meaning: "教授",
      example: "The professor encouraged us to question everything we read.",
      exampleZh: "教授鼓励我们质疑读到的一切。",
      tag: "校园",
    },
    {
      word: "scholarship",
      phonetic: "/ˈskɒləʃɪp/",
      pos: "n.",
      meaning: "奖学金；学问",
      example: "She won a full scholarship after an excellent interview.",
      exampleZh: "她在面试中表现出色，获得了全额奖学金。",
      tag: "校园",
    },
    {
      word: "semester",
      phonetic: "/sɪˈmestə(r)/",
      pos: "n.",
      meaning: "学期",
      example: "This semester I plan to read at least ten English novels.",
      exampleZh: "这学期我计划至少读十本英文小说。",
      tag: "校园",
    },
    {
      word: "seminar",
      phonetic: "/ˈsemɪnɑː(r)/",
      pos: "n.",
      meaning: "研讨会；专题课",
      example: "The seminar invites students to discuss social issues freely.",
      exampleZh: "这场研讨会邀请学生自由讨论社会议题。",
      tag: "校园",
    },

    // ---------- 环保 16 ----------
    {
      word: "climate",
      phonetic: "/ˈklaɪmət/",
      pos: "n.",
      meaning: "气候；氛围",
      example: "Climate change is one of the greatest challenges of our time.",
      exampleZh: "气候变化是我们这个时代最大的挑战之一。",
      tag: "环保",
    },
    {
      word: "conservation",
      phonetic: "/ˌkɒnsəˈveɪʃn/",
      pos: "n.",
      meaning: "保护；节约",
      example: "Wildlife conservation requires the efforts of the whole society.",
      exampleZh: "野生动物保护需要全社会的努力。",
      tag: "环保",
    },
    {
      word: "contaminate",
      phonetic: "/kənˈtæmɪneɪt/",
      pos: "v.",
      meaning: "污染；弄脏",
      example: "Waste water from the factory contaminated the nearby river.",
      exampleZh: "工厂排放的废水污染了附近的河流。",
      tag: "环保",
    },
    {
      word: "deforestation",
      phonetic: "/ˌdiːˌfɒrɪˈsteɪʃn/",
      pos: "n.",
      meaning: "森林砍伐；毁林",
      example: "Deforestation has destroyed the homes of many wild animals.",
      exampleZh: "森林砍伐破坏了许多野生动物的家园。",
      tag: "环保",
    },
    {
      word: "ecology",
      phonetic: "/iˈkɒlədʒi/",
      pos: "n.",
      meaning: "生态；生态学",
      example: "Building the road may damage the local ecology.",
      exampleZh: "修建这条公路可能会破坏当地生态。",
      tag: "环保",
    },
    {
      word: "emission",
      phonetic: "/ɪˈmɪʃn/",
      pos: "n.",
      meaning: "排放；排放物",
      example: "The government aims to cut carbon emissions by half.",
      exampleZh: "政府的目标是将碳排放减少一半。",
      tag: "环保",
    },
    {
      word: "endangered",
      phonetic: "/ɪnˈdeɪndʒəd/",
      pos: "adj.",
      meaning: "濒危的；有危险的",
      example: "The giant panda was once an endangered species.",
      exampleZh: "大熊猫曾经是濒危物种。",
      tag: "环保",
    },
    {
      word: "environment",
      phonetic: "/ɪnˈvaɪrənmənt/",
      pos: "n.",
      meaning: "环境；周围状况",
      example: "Everyone has a responsibility to protect the environment.",
      exampleZh: "每个人都有责任保护环境。",
      tag: "环保",
    },
    {
      word: "greenhouse",
      phonetic: "/ˈɡriːnhaʊs/",
      pos: "n.",
      meaning: "温室",
      example: "Greenhouse gases trap heat and warm the planet.",
      exampleZh: "温室气体困住热量，使地球变暖。",
      tag: "环保",
    },
    {
      word: "habitat",
      phonetic: "/ˈhæbɪtæt/",
      pos: "n.",
      meaning: "栖息地；生活环境",
      example: "Pollution has destroyed the natural habitat of many birds.",
      exampleZh: "污染破坏了许多鸟类的自然栖息地。",
      tag: "环保",
    },
    {
      word: "pollution",
      phonetic: "/pəˈluːʃn/",
      pos: "n.",
      meaning: "污染；污染物",
      example: "Plastic pollution in the ocean is becoming worse.",
      exampleZh: "海洋中的塑料污染正变得越来越严重。",
      tag: "环保",
    },
    {
      word: "recycle",
      phonetic: "/ˌriːˈsaɪkl/",
      pos: "v.",
      meaning: "回收利用；再循环",
      example: "We should recycle paper, glass and metal instead of throwing them away.",
      exampleZh: "我们应该回收纸张、玻璃和金属，而不是把它们扔掉。",
      tag: "环保",
    },
    {
      word: "renewable",
      phonetic: "/rɪˈnjuːəbl/",
      pos: "adj.",
      meaning: "可再生的；可续期的",
      example: "Wind and solar power are renewable sources of energy.",
      exampleZh: "风能和太阳能是可再生能源。",
      tag: "环保",
    },
    {
      word: "species",
      phonetic: "/ˈspiːʃiːz/",
      pos: "n.",
      meaning: "物种；种类",
      example: "Many species are disappearing faster than ever before.",
      exampleZh: "许多物种正以比以往更快的速度消失。",
      tag: "环保",
    },
    {
      word: "sustainable",
      phonetic: "/səˈsteɪnəbl/",
      pos: "adj.",
      meaning: "可持续的；可维持的",
      example: "Sustainable development balances economic growth and environmental protection.",
      exampleZh: "可持续发展平衡了经济增长与环境保护。",
      tag: "环保",
    },
    {
      word: "wildlife",
      phonetic: "/ˈwaɪldlaɪf/",
      pos: "n.",
      meaning: "野生动物；野生生物",
      example: "The national park protects wildlife from illegal hunting.",
      exampleZh: "国家公园保护野生动物免受非法捕猎。",
      tag: "环保",
    },

    // ---------- 健康 14 ----------
    {
      word: "anxiety",
      phonetic: "/æŋˈzaɪəti/",
      pos: "n.",
      meaning: "焦虑；担心",
      example: "Deep breathing can help reduce anxiety before an exam.",
      exampleZh: "深呼吸有助于缓解考试前的焦虑。",
      tag: "健康",
    },
    {
      word: "appetite",
      phonetic: "/ˈæpɪtaɪt/",
      pos: "n.",
      meaning: "食欲；欲望",
      example: "Regular exercise can improve your appetite and sleep quality.",
      exampleZh: "规律锻炼能改善食欲和睡眠质量。",
      tag: "健康",
    },
    {
      word: "balance",
      phonetic: "/ˈbæləns/",
      pos: "n./v.",
      meaning: "平衡；均衡",
      example: "College students should strike a balance between study and rest.",
      exampleZh: "大学生应该在学习和休息之间取得平衡。",
      tag: "健康",
    },
    {
      word: "disease",
      phonetic: "/dɪˈziːz/",
      pos: "n.",
      meaning: "疾病；病害",
      example: "A healthy diet lowers the risk of heart disease.",
      exampleZh: "健康的饮食能降低患心脏病的风险。",
      tag: "健康",
    },
    {
      word: "emotion",
      phonetic: "/ɪˈməʊʃn/",
      pos: "n.",
      meaning: "情绪；情感",
      example: "Writing a diary is a good way to deal with negative emotions.",
      exampleZh: "写日记是处理负面情绪的好方法。",
      tag: "健康",
    },
    {
      word: "exercise",
      phonetic: "/ˈeksəsaɪz/",
      pos: "n./v.",
      meaning: "锻炼；练习",
      example: "Thirty minutes of exercise a day keeps you energetic.",
      exampleZh: "每天锻炼三十分钟能让你保持精力充沛。",
      tag: "健康",
    },
    {
      word: "fatigue",
      phonetic: "/fəˈtiːɡ/",
      pos: "n.",
      meaning: "疲劳；劳累",
      example: "Long screen time may cause eye fatigue and headaches.",
      exampleZh: "长时间看屏幕可能导致眼睛疲劳和头痛。",
      tag: "健康",
    },
    {
      word: "mental",
      phonetic: "/ˈmentl/",
      pos: "adj.",
      meaning: "心理的；精神的",
      example: "Schools are paying more attention to students' mental health.",
      exampleZh: "学校越来越关注学生的心理健康。",
      tag: "健康",
    },
    {
      word: "nutrition",
      phonetic: "/njuˈtrɪʃn/",
      pos: "n.",
      meaning: "营养；营养学",
      example: "Good nutrition is the foundation of a healthy body.",
      exampleZh: "良好的营养是健康身体的基础。",
      tag: "健康",
    },
    {
      word: "obesity",
      phonetic: "/əʊˈbiːsəti/",
      pos: "n.",
      meaning: "肥胖；肥胖症",
      example: "Childhood obesity has become a public health problem.",
      exampleZh: "儿童肥胖已成为一个公共健康问题。",
      tag: "健康",
    },
    {
      word: "pressure",
      phonetic: "/ˈpreʃə(r)/",
      pos: "n.",
      meaning: "压力；压强",
      example: "Many students feel great pressure before the final exams.",
      exampleZh: "许多学生在期末考试前感到巨大压力。",
      tag: "健康",
    },
    {
      word: "psychology",
      phonetic: "/saɪˈkɒlədʒi/",
      pos: "n.",
      meaning: "心理学；心理",
      example: "She chose psychology because she wants to understand people.",
      exampleZh: "她选择心理学是因为她想理解人。",
      tag: "健康",
    },
    {
      word: "stress",
      phonetic: "/stres/",
      pos: "n./v.",
      meaning: "压力；强调",
      example: "Listening to music is a simple way to relieve stress.",
      exampleZh: "听音乐是缓解压力的一种简单方式。",
      tag: "健康",
    },
    {
      word: "therapy",
      phonetic: "/ˈθerəpi/",
      pos: "n.",
      meaning: "治疗；疗法",
      example: "Talking with a counselor can be an effective form of therapy.",
      exampleZh: "与咨询师交谈可以是一种有效的治疗方式。",
      tag: "健康",
    },

    // ---------- 心理 10 ----------
    {
      word: "depression",
      phonetic: "/dɪˈpreʃn/",
      pos: "n.",
      meaning: "抑郁；沮丧；萧条",
      example: "People with depression should seek professional help in time.",
      exampleZh: "抑郁症患者应及时寻求专业帮助。",
      tag: "心理",
    },
    {
      word: "confidence",
      phonetic: "/ˈkɒnfɪdəns/",
      pos: "n.",
      meaning: "信心；信任",
      example: "Speaking in public helped her build confidence.",
      exampleZh: "公开演讲帮助她建立了自信。",
      tag: "心理",
    },
    {
      word: "concentrate",
      phonetic: "/ˈkɒnsntreɪt/",
      pos: "v.",
      meaning: "集中（注意力）；浓缩",
      example: "It is hard to concentrate when your phone keeps ringing.",
      exampleZh: "手机一直响时很难集中注意力。",
      tag: "心理",
    },
    {
      word: "motivation",
      phonetic: "/ˌməʊtɪˈveɪʃn/",
      pos: "n.",
      meaning: "动机；积极性",
      example: "Clear goals give students strong motivation to study.",
      exampleZh: "明确的目标给学生强大的学习动力。",
      tag: "心理",
    },
    {
      word: "resilience",
      phonetic: "/rɪˈzɪliəns/",
      pos: "n.",
      meaning: "韧性；恢复力",
      example: "Resilience helps us recover quickly from setbacks.",
      exampleZh: "韧性帮助我们迅速从挫折中恢复。",
      tag: "心理",
    },
    {
      word: "symptom",
      phonetic: "/ˈsɪmptəm/",
      pos: "n.",
      meaning: "症状；征兆",
      example: "Constant tiredness can be a symptom of poor sleep.",
      exampleZh: "持续疲劳可能是睡眠不足的一个症状。",
      tag: "心理",
    },
    {
      word: "treatment",
      phonetic: "/ˈtriːtmənt/",
      pos: "n.",
      meaning: "治疗；对待；处理",
      example: "Early treatment can prevent the problem from getting worse.",
      exampleZh: "早期治疗可以防止问题恶化。",
      tag: "心理",
    },
    {
      word: "mood",
      phonetic: "/muːd/",
      pos: "n.",
      meaning: "心情；情绪",
      example: "A short walk in the sun can improve your mood.",
      exampleZh: "在阳光下散步一小会儿能改善心情。",
      tag: "心理",
    },
    {
      word: "personality",
      phonetic: "/ˌpɜːsəˈnæləti/",
      pos: "n.",
      meaning: "性格；个性",
      example: "Your personality may influence how you deal with stress.",
      exampleZh: "你的性格可能影响你应对压力的方式。",
      tag: "心理",
    },
    {
      word: "well-being",
      phonetic: "/ˌwel ˈbiːɪŋ/",
      pos: "n.",
      meaning: "幸福；健康安乐",
      example: "Work-life balance is important for our overall well-being.",
      exampleZh: "工作与生活的平衡对我们的整体幸福很重要。",
      tag: "心理",
    },

    // ---------- 文化 8 ----------
    {
      word: "advertise",
      phonetic: "/ˈædvətaɪz/",
      pos: "v.",
      meaning: "做广告；宣传",
      example: "The company advertises its products mainly on social media.",
      exampleZh: "这家公司主要在社交媒体上宣传产品。",
      tag: "文化",
    },
    {
      word: "audience",
      phonetic: "/ˈɔːdiəns/",
      pos: "n.",
      meaning: "观众；听众",
      example: "The speaker asked the audience to share their opinions.",
      exampleZh: "演讲者请观众分享他们的观点。",
      tag: "文化",
    },
    {
      word: "broadcast",
      phonetic: "/ˈbrɔːdkɑːst/",
      pos: "v./n.",
      meaning: "广播；播出",
      example: "The ceremony will be broadcast live on the university website.",
      exampleZh: "典礼将在学校网站上直播。",
      tag: "文化",
    },
    {
      word: "celebrity",
      phonetic: "/səˈlebrəti/",
      pos: "n.",
      meaning: "名人；名声",
      example: "Many young people follow celebrities on social media.",
      exampleZh: "许多年轻人在社交媒体上关注名人。",
      tag: "文化",
    },
    {
      word: "media",
      phonetic: "/ˈmiːdiə/",
      pos: "n.",
      meaning: "媒体；传播媒介",
      example: "The media should report facts rather than spread rumors.",
      exampleZh: "媒体应该报道事实，而不是传播谣言。",
      tag: "文化",
    },
    {
      word: "publish",
      phonetic: "/ˈpʌblɪʃ/",
      pos: "v.",
      meaning: "出版；发布",
      example: "The university publishes its research results every year.",
      exampleZh: "这所大学每年发布研究成果。",
      tag: "文化",
    },
    {
      word: "stereotype",
      phonetic: "/ˈsteriətaɪp/",
      pos: "n./v.",
      meaning: "刻板印象；对……形成刻板看法",
      example: "We should avoid judging people based on stereotypes.",
      exampleZh: "我们应该避免基于刻板印象来评判他人。",
      tag: "文化",
    },
    {
      word: "documentary",
      phonetic: "/ˌdɒkjuˈmentri/",
      pos: "n.",
      meaning: "纪录片",
      example: "The documentary shows how plastic waste harms sea animals.",
      exampleZh: "这部纪录片展示了塑料垃圾如何伤害海洋动物。",
      tag: "文化",
    },

    // ---------- 职场 12 ----------
    {
      word: "apply",
      phonetic: "/əˈplaɪ/",
      pos: "v.",
      meaning: "申请；应用；涂抹",
      example: "You can apply for the internship through the career center.",
      exampleZh: "你可以通过就业中心申请这份实习。",
      tag: "职场",
    },
    {
      word: "career",
      phonetic: "/kəˈrɪə(r)/",
      pos: "n.",
      meaning: "职业；事业",
      example: "The workshop helps students plan their future careers.",
      exampleZh: "这个工作坊帮助学生规划未来的职业。",
      tag: "职场",
    },
    {
      word: "colleague",
      phonetic: "/ˈkɒliːɡ/",
      pos: "n.",
      meaning: "同事；同僚",
      example: "She gets along well with her colleagues in the office.",
      exampleZh: "她和办公室里的同事相处得很好。",
      tag: "职场",
    },
    {
      word: "interview",
      phonetic: "/ˈɪntəvjuː/",
      pos: "n./v.",
      meaning: "面试；采访",
      example: "He prepared carefully for the job interview.",
      exampleZh: "他为求职面试做了充分准备。",
      tag: "职场",
    },
    {
      word: "profession",
      phonetic: "/prəˈfeʃn/",
      pos: "n.",
      meaning: "职业；行业",
      example: "Teaching is a profession that requires patience and passion.",
      exampleZh: "教师是一个需要耐心与热情的职业。",
      tag: "职场",
    },
    {
      word: "promotion",
      phonetic: "/prəˈməʊʃn/",
      pos: "n.",
      meaning: "晋升；促销；推广",
      example: "After two years of hard work, she got a promotion.",
      exampleZh: "经过两年的努力，她获得了晋升。",
      tag: "职场",
    },
    {
      word: "recruit",
      phonetic: "/rɪˈkruːt/",
      pos: "v.",
      meaning: "招聘；招募",
      example: "The company plans to recruit fifty new employees this spring.",
      exampleZh: "公司计划今年春天招聘五十名新员工。",
      tag: "职场",
    },
    {
      word: "resume",
      phonetic: "/ˈrezjumeɪ/",
      pos: "n.",
      meaning: "简历；履历",
      example: "Keep your resume short and focused on relevant experience.",
      exampleZh: "简历要简短，并突出相关经历。",
      tag: "职场",
    },
    {
      word: "skill",
      phonetic: "/skɪl/",
      pos: "n.",
      meaning: "技能；技巧",
      example: "Communication is one of the most important skills at work.",
      exampleZh: "沟通是工作中最重要的技能之一。",
      tag: "职场",
    },
    {
      word: "teamwork",
      phonetic: "/ˈtiːmwɜːk/",
      pos: "n.",
      meaning: "团队合作",
      example: "Good teamwork can turn a difficult task into an easy one.",
      exampleZh: "良好的团队合作能把困难的任务变得简单。",
      tag: "职场",
    },
    {
      word: "workplace",
      phonetic: "/ˈwɜːkpleɪs/",
      pos: "n.",
      meaning: "工作场所；职场",
      example: "A friendly workplace makes employees more productive.",
      exampleZh: "友好的工作场所能让员工更高效。",
      tag: "职场",
    },
    {
      word: "opportunity",
      phonetic: "/ˌɒpəˈtjuːnəti/",
      pos: "n.",
      meaning: "机会；时机",
      example: "The exchange program offers a valuable opportunity to travel abroad.",
      exampleZh: "交换项目提供了宝贵的出国机会。",
      tag: "职场",
    },

    // ---------- 旅行 10 ----------
    {
      word: "commute",
      phonetic: "/kəˈmjuːt/",
      pos: "v./n.",
      meaning: "通勤；上下班路程",
      example: "He commutes to work by subway every morning.",
      exampleZh: "他每天早上乘地铁通勤上班。",
      tag: "旅行",
    },
    {
      word: "destination",
      phonetic: "/ˌdestɪˈneɪʃn/",
      pos: "n.",
      meaning: "目的地；终点",
      example: "The small town has become a popular tourist destination.",
      exampleZh: "这个小镇已成为热门旅游目的地。",
      tag: "旅行",
    },
    {
      word: "journey",
      phonetic: "/ˈdʒɜːni/",
      pos: "n.",
      meaning: "旅程；行程",
      example: "The train journey took nearly six hours.",
      exampleZh: "这段火车旅程花了将近六个小时。",
      tag: "旅行",
    },
    {
      word: "luggage",
      phonetic: "/ˈlʌɡɪdʒ/",
      pos: "n.",
      meaning: "行李",
      example: "Please keep your luggage with you at all times.",
      exampleZh: "请随时看管好你的行李。",
      tag: "旅行",
    },
    {
      word: "passport",
      phonetic: "/ˈpɑːspɔːt/",
      pos: "n.",
      meaning: "护照",
      example: "Check that your passport is valid before booking the flight.",
      exampleZh: "预订航班前请确认护照有效。",
      tag: "旅行",
    },
    {
      word: "transportation",
      phonetic: "/ˌtrænspɔːˈteɪʃn/",
      pos: "n.",
      meaning: "交通；运输",
      example: "Public transportation in the city is cheap and convenient.",
      exampleZh: "这座城市的公共交通既便宜又方便。",
      tag: "旅行",
    },
    {
      word: "vehicle",
      phonetic: "/ˈviːəkl/",
      pos: "n.",
      meaning: "车辆；交通工具",
      example: "Electric vehicles are becoming more common on the road.",
      exampleZh: "电动汽车在路上越来越常见。",
      tag: "旅行",
    },
    {
      word: "traffic",
      phonetic: "/ˈtræfɪk/",
      pos: "n.",
      meaning: "交通；流量",
      example: "We left early to avoid the morning traffic.",
      exampleZh: "我们早早出发以避开早高峰。",
      tag: "旅行",
    },
    {
      word: "abroad",
      phonetic: "/əˈbrɔːd/",
      pos: "adv.",
      meaning: "在国外；到国外",
      example: "Studying abroad can broaden your horizons.",
      exampleZh: "出国留学能开阔你的视野。",
      tag: "旅行",
    },
    {
      word: "accommodation",
      phonetic: "/əˌkɒməˈdeɪʃn/",
      pos: "n.",
      meaning: "住宿；住处",
      example: "The university provides accommodation for international students.",
      exampleZh: "学校为国际学生提供住宿。",
      tag: "旅行",
    },
  ];

  // ==================== 四级写作 & 翻译高分好句（36 条） ====================

  const CET4_PHRASES = [
    // 开头 8
    {
      id: "open-1",
      category: "开头",
      en: "With the rapid development of society, ______ has become a topic of heated discussion.",
      zh: "随着社会的快速发展，______已成为人们热议的话题。",
      tags: ["with the rapid development of", "heated discussion"],
    },
    {
      id: "open-2",
      category: "开头",
      en: "Nowadays, an increasing number of people are beginning to realize that ______.",
      zh: "如今，越来越多的人开始意识到______。",
      tags: ["an increasing number of", "realize"],
    },
    {
      id: "open-3",
      category: "开头",
      en: "When it comes to ______, opinions vary from person to person.",
      zh: "谈到______，人们的看法因人而异。",
      tags: ["when it comes to", "opinions vary"],
    },
    {
      id: "open-4",
      category: "开头",
      en: "As a college student, I firmly believe that ______ is of great significance to our future.",
      zh: "作为一名大学生，我坚信______对我们的未来意义重大。",
      tags: ["firmly believe", "of great significance"],
    },
    {
      id: "open-5",
      category: "开头",
      en: "There is no denying that ______ plays an indispensable role in our daily life.",
      zh: "不可否认，______在我们的日常生活中扮演着不可或缺的角色。",
      tags: ["there is no denying that", "indispensable role"],
    },
    {
      id: "open-6",
      category: "开头",
      en: "Recent surveys indicate that ______ has aroused widespread concern among the public.",
      zh: "近期调查表明，______已引起公众的广泛关注。",
      tags: ["recent surveys indicate", "widespread concern"],
    },
    {
      id: "open-7",
      category: "开头",
      en: "It is universally acknowledged that ______ is closely related to our quality of life.",
      zh: "众所周知，______与我们的生活质量密切相关。",
      tags: ["universally acknowledged", "be closely related to"],
    },
    {
      id: "open-8",
      category: "开头",
      en: "Nothing is more important than ______ when we strive for a better future.",
      zh: "当我们为更美好的未来奋斗时，没有什么比______更重要。",
      tags: ["nothing is more important than", "strive for"],
    },

    // 论证 8
    {
      id: "arg-1",
      category: "论证",
      en: "On the one hand, ______ brings us convenience; on the other hand, it may cause unexpected problems.",
      zh: "一方面，______给我们带来便利；另一方面，它也可能引发意想不到的问题。",
      tags: ["on the one hand", "on the other hand"],
    },
    {
      id: "arg-2",
      category: "论证",
      en: "A case in point is that ______, which clearly shows the importance of taking action.",
      zh: "一个恰当的例子是______，这清楚地说明了采取行动的重要性。",
      tags: ["a case in point", "take action"],
    },
    {
      id: "arg-3",
      category: "论证",
      en: "Compared with ______, ______ has obvious advantages in terms of efficiency and cost.",
      zh: "与______相比，______在效率和成本方面具有明显优势。",
      tags: ["compared with", "obvious advantages", "in terms of"],
    },
    {
      id: "arg-4",
      category: "论证",
      en: "The reason why ______ lies in the fact that people are paying more attention to it.",
      zh: "______的原因在于人们正越来越关注它。",
      tags: ["the reason why", "lies in the fact that"],
    },
    {
      id: "arg-5",
      category: "论证",
      en: "It is not difficult to find that ______ has a profound impact on our study and life.",
      zh: "不难发现，______对我们的学习和生活有着深远的影响。",
      tags: ["it is not difficult to find", "profound impact"],
    },
    {
      id: "arg-6",
      category: "论证",
      en: "Take ______ as an example, which clearly demonstrates that small changes can make a big difference.",
      zh: "以______为例，这清楚地表明小改变也能带来大不同。",
      tags: ["take ... as an example", "make a big difference"],
    },
    {
      id: "arg-7",
      category: "论证",
      en: "Moreover, ______ not only improves our efficiency but also enriches our experience.",
      zh: "此外，______不仅提高了我们的效率，也丰富了我们的经历。",
      tags: ["moreover", "not only ... but also"],
    },
    {
      id: "arg-8",
      category: "论证",
      en: "It goes without saying that ______ is closely connected with the choices we make every day.",
      zh: "不言而喻，______与我们每天做出的选择密切相关。",
      tags: ["it goes without saying", "be connected with"],
    },

    // 结尾 8
    {
      id: "end-1",
      category: "结尾",
      en: "In conclusion, it is high time that we took effective measures to ______.",
      zh: "总之，是时候采取有效措施去______了。",
      tags: ["in conclusion", "it is high time that", "effective measures"],
    },
    {
      id: "end-2",
      category: "结尾",
      en: "From what has been discussed above, we can safely draw the conclusion that ______.",
      zh: "综上所述，我们可以有把握地得出结论：______。",
      tags: ["from what has been discussed above", "draw the conclusion"],
    },
    {
      id: "end-3",
      category: "结尾",
      en: "Therefore, joint efforts from both individuals and society are required to ______.",
      zh: "因此，需要个人与社会共同努力去______。",
      tags: ["joint efforts", "individuals and society"],
    },
    {
      id: "end-4",
      category: "结尾",
      en: "As long as we ______, we will surely build a more harmonious and promising future.",
      zh: "只要我们______，就一定能建设一个更和谐、更有希望的未来。",
      tags: ["as long as", "harmonious", "promising future"],
    },
    {
      id: "end-5",
      category: "结尾",
      en: "It is our responsibility to ______ and make the world a better place.",
      zh: "我们有责任______，让世界变得更美好。",
      tags: ["it is our responsibility to", "make the world a better place"],
    },
    {
      id: "end-6",
      category: "结尾",
      en: "I am firmly convinced that the future of ______ will be bright and promising.",
      zh: "我坚信______的未来将光明而充满希望。",
      tags: ["firmly convinced", "bright and promising"],
    },
    {
      id: "end-7",
      category: "结尾",
      en: "Let us take action right now before it is too late.",
      zh: "让我们趁还来得及，立即行动起来。",
      tags: ["take action", "before it is too late"],
    },
    {
      id: "end-8",
      category: "结尾",
      en: "Only by ______ can we embrace a brighter and more sustainable future.",
      zh: "只有通过______，我们才能拥抱更加光明、更可持续的未来。",
      tags: ["only by", "embrace", "sustainable future"],
    },

    // 翻译亮点 12
    {
      id: "trans-1",
      category: "翻译亮点",
      en: "play an increasingly important role in",
      zh: "在……中发挥越来越重要的作用",
      tags: ["increasingly", "play a role in"],
    },
    {
      id: "trans-2",
      category: "翻译亮点",
      en: "make full use of",
      zh: "充分利用",
      tags: ["make use of", "full"],
    },
    {
      id: "trans-3",
      category: "翻译亮点",
      en: "have a profound impact on",
      zh: "对……产生深远影响",
      tags: ["profound", "impact"],
    },
    {
      id: "trans-4",
      category: "翻译亮点",
      en: "strike a balance between A and B",
      zh: "在 A 与 B 之间取得平衡",
      tags: ["strike a balance", "between"],
    },
    {
      id: "trans-5",
      category: "翻译亮点",
      en: "be deeply rooted in",
      zh: "深深植根于",
      tags: ["deeply rooted in", "be rooted in"],
    },
    {
      id: "trans-6",
      category: "翻译亮点",
      en: "witness rapid growth",
      zh: "见证快速增长",
      tags: ["witness", "rapid growth"],
    },
    {
      id: "trans-7",
      category: "翻译亮点",
      en: "raise public awareness of",
      zh: "提高公众对……的意识",
      tags: ["raise awareness", "public"],
    },
    {
      id: "trans-8",
      category: "翻译亮点",
      en: "lay a solid foundation for",
      zh: "为……奠定坚实基础",
      tags: ["lay a foundation", "solid"],
    },
    {
      id: "trans-9",
      category: "翻译亮点",
      en: "spare no effort to",
      zh: "不遗余力地做……",
      tags: ["spare no effort", "make every effort"],
    },
    {
      id: "trans-10",
      category: "翻译亮点",
      en: "keep pace with the times",
      zh: "与时俱进",
      tags: ["keep pace with", "the times"],
    },
    {
      id: "trans-11",
      category: "翻译亮点",
      en: "contribute to the sustainable development of",
      zh: "为……的可持续发展作出贡献",
      tags: ["contribute to", "sustainable development"],
    },
    {
      id: "trans-12",
      category: "翻译亮点",
      en: "bridge the gap between",
      zh: "弥合……之间的差距",
      tags: ["bridge the gap", "between"],
    },
  ];

  const CET4_PHRASE_CATEGORY_META = {
    开头: { icon: "🌅", cls: "is-open" },
    论证: { icon: "⚖️", cls: "is-arg" },
    结尾: { icon: "🎯", cls: "is-end" },
    翻译亮点: { icon: "✨", cls: "is-trans" },
  };

  const CET4_FILTERS = [
    { id: "all", label: "全部词条", icon: "📚" },
    { id: "unlearned", label: "未学习", icon: "🆕" },
    { id: "starred", label: "仅看生词", icon: "⭐" },
    { id: "due", label: "待复习", icon: "⏰" },
    { id: "mastered", label: "已掌握", icon: "✅" },
  ];

  // ==================== 状态与持久化 ====================

  const cet4Runtime = {
    mounted: false,
    root: null,
    activeTab: "study",
    mode: "flashcard",
    dictQuery: "",
    dictFilter: "all",
    dictTag: "全部",
    dictPage: 0,
    quoteCategory: "全部",
    quoteFavOnly: false,
    customFormOpen: false,
    flash: null,
    typing: null,
    quiz: null,
    importBusy: false,
    speechWarnedAt: 0,
    lastSpokenWord: "",
  };

  function cet4Today() {
    if (typeof window.todayIso === "function") return window.todayIso();
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
      d.getDate()
    ).padStart(2, "0")}`;
  }

  function cet4AddDays(dateStr, days) {
    const base = /^\d{4}-\d{2}-\d{2}$/.test(String(dateStr)) ? String(dateStr) : cet4Today();
    const parts = base.split("-").map(Number);
    const d = new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0, 0);
    d.setDate(d.getDate() + Number(days || 0));
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
      d.getDate()
    ).padStart(2, "0")}`;
  }

  function cet4DateDiff(fromDate, toDate) {
    if (!fromDate || !toDate) return 0;
    const a = new Date(`${fromDate}T12:00:00`);
    const b = new Date(`${toDate}T12:00:00`);
    return Math.round((b.getTime() - a.getTime()) / 86400000);
  }

  function cet4Escape(str) {
    if (typeof window.escapeHtml === "function") return window.escapeHtml(str);
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function cet4Toast(msg) {
    if (typeof window.showToast === "function") {
      window.showToast(msg);
    } else if (window.console && console.log) {
      console.log(`[CET-4] ${msg}`);
    }
  }

  function cet4DefaultState() {
    return {
      version: 1,
      settings: {
        dailyGoal: 30,
        accent: "en-US",
        autoSpeak: true,
        keySound: true,
        activeTab: "study",
        mode: "flashcard",
      },
      progress: {},
      importedWords: [],
      phrases: { favorites: [], custom: [] },
      activity: {},
      checkin: { lastDate: "", lastSyncedAt: "" },
    };
  }

  function cet4NormalizeState(raw) {
    const base = cet4DefaultState();
    if (!raw || typeof raw !== "object") return base;
    const settings = raw.settings && typeof raw.settings === "object" ? raw.settings : {};
    const goal = Number(settings.dailyGoal);
    base.settings.dailyGoal = CET4_DAILY_GOALS.includes(goal)
      ? goal
      : Math.min(1000, Math.max(1, Math.round(goal) || 30));
    base.settings.accent = settings.accent === "en-GB" ? "en-GB" : "en-US";
    base.settings.autoSpeak = settings.autoSpeak !== false;
    base.settings.keySound = settings.keySound !== false;
    base.settings.activeTab = ["study", "dict", "quotes"].includes(settings.activeTab)
      ? settings.activeTab
      : "study";
    base.settings.mode = ["flashcard", "typing", "quiz"].includes(settings.mode)
      ? settings.mode
      : "flashcard";

    if (raw.progress && typeof raw.progress === "object") {
      Object.keys(raw.progress).forEach((key) => {
        const item = raw.progress[key];
        if (!item || typeof item !== "object") return;
        const stage = Math.min(CET4_MASTERED_STAGE, Math.max(0, Math.round(Number(item.stage) || 0)));
        const nextReviewDate = /^\d{4}-\d{2}-\d{2}$/.test(String(item.nextReviewDate))
          ? String(item.nextReviewDate)
          : cet4Today();
        base.progress[String(key).toLowerCase()] = {
          stage,
          nextReviewDate,
          wrongCount: Math.max(0, Math.round(Number(item.wrongCount) || 0)),
          starred: Boolean(item.starred),
          mastered: Boolean(item.mastered) || stage >= CET4_MASTERED_STAGE,
          introducedDate: /^\d{4}-\d{2}-\d{2}$/.test(String(item.introducedDate))
            ? String(item.introducedDate)
            : "",
          lastReviewDate: /^\d{4}-\d{2}-\d{2}$/.test(String(item.lastReviewDate))
            ? String(item.lastReviewDate)
            : "",
          correctCount: Math.max(0, Math.round(Number(item.correctCount) || 0)),
          totalReviews: Math.max(0, Math.round(Number(item.totalReviews) || 0)),
        };
      });
    }

    if (Array.isArray(raw.importedWords)) {
      base.importedWords = raw.importedWords.filter((w) => w && typeof w.word === "string" && w.word.trim());
    }

    if (raw.phrases && typeof raw.phrases === "object") {
      if (Array.isArray(raw.phrases.favorites)) {
        base.phrases.favorites = raw.phrases.favorites.filter((id) => typeof id === "string");
      }
      if (Array.isArray(raw.phrases.custom)) {
        base.phrases.custom = raw.phrases.custom.filter(
          (p) => p && typeof p.en === "string" && typeof p.zh === "string"
        );
      }
    }

    if (raw.activity && typeof raw.activity === "object") {
      Object.keys(raw.activity).forEach((date) => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
        const a = raw.activity[date];
        if (!a || typeof a !== "object") return;
        base.activity[date] = {
          newWords: Math.max(0, Math.round(Number(a.newWords) || 0)),
          reviews: Math.max(0, Math.round(Number(a.reviews) || 0)),
          quizzes: Math.max(0, Math.round(Number(a.quizzes) || 0)),
          minutes: Math.max(0, Math.round(Number(a.minutes) || 0)),
        };
      });
    }

    if (raw.checkin && typeof raw.checkin === "object") {
      base.checkin.lastDate = /^\d{4}-\d{2}-\d{2}$/.test(String(raw.checkin.lastDate))
        ? String(raw.checkin.lastDate)
        : "";
      base.checkin.lastSyncedAt = typeof raw.checkin.lastSyncedAt === "string" ? raw.checkin.lastSyncedAt : "";
    }
    return base;
  }

  function cet4LoadState() {
    try {
      const raw = localStorage.getItem(CET4_STORAGE_KEY);
      if (!raw) return cet4DefaultState();
      return cet4NormalizeState(JSON.parse(raw));
    } catch (err) {
      return cet4DefaultState();
    }
  }

  let cet4State = cet4LoadState();
  const cet4BuiltinWords = new Map(
    CET4_WORDS.map((entry) => [entry.word.toLowerCase(), { ...entry, source: "builtin" }])
  );
  let cet4WordCache = null;

  async function cet4LoadFullWords() {
    let entries;
    try {
      const response = await fetch("/static/data/cet4_full.json");
      if (!response.ok) return;
      entries = await response.json();
    } catch {
      return;
    }
    if (!Array.isArray(entries) || !entries.length) return;

    const previousSize = cet4BuiltinWords.size;
    entries.forEach((entry) => {
      if (!entry || typeof entry.word !== "string") return;
      const word = entry.word.trim();
      const key = word.toLowerCase();
      if (key && !cet4BuiltinWords.has(key)) {
        cet4BuiltinWords.set(key, { ...entry, word, source: "builtin" });
      }
    });
    if (cet4BuiltinWords.size === previousSize) return;
    cet4WordCache = null;

    if (!cet4Runtime.mounted) return;
    const heroCount = document.getElementById("cet4HeroWordCount");
    if (heroCount) heroCount.textContent = `📚 ${cet4AllWords().length} 个词`;
    const tab = cet4TabKey();
    if (tab === "dict") {
      const dictTotal = document.getElementById("cet4DictTotal");
      if (dictTotal) dictTotal.textContent = `📚 词库 ${cet4AllWords().length}`;
      const tags = document.getElementById("cet4DictTags");
      if (tags) tags.innerHTML = cet4DictTagChipsHtml();
      cet4DictRefreshList();
    } else if (tab === "flashcard" && cet4Runtime.flash?.queue.length === 0) {
      cet4Runtime.flash = null;
      cet4RenderPanel();
    }
    cet4RefreshStats();
  }

  function cet4SaveState() {
    try {
      localStorage.setItem(CET4_STORAGE_KEY, JSON.stringify(cet4State));
      return true;
    } catch (err) {
      return false;
    }
  }

  function cet4WordIndex() {
    if (cet4WordCache) return cet4WordCache;
    const map = new Map(cet4BuiltinWords);
    (cet4State.importedWords || []).forEach((entry) => {
      if (!entry || !entry.word) return;
      const word = String(entry.word).trim();
      const key = word.toLowerCase();
      const old = map.get(key) || {};
      map.set(
        key,
        Object.assign({}, old, entry, {
          word,
          phonetic: entry.phonetic || old.phonetic || "",
          pos: entry.pos || old.pos || "",
          meaning: entry.meaning || old.meaning || "（导入词条，暂无释义）",
          example: entry.example || old.example || "",
          exampleZh: entry.exampleZh || old.exampleZh || "",
          tag: entry.tag || old.tag || "扩展",
          source: "imported",
        })
      );
    });
    cet4WordCache = { byKey: map, words: Array.from(map.values()), sortedWords: null };
    return cet4WordCache;
  }

  function cet4AllWords() {
    return cet4WordIndex().words;
  }

  function cet4GetWord(word) {
    const key = String(word || "").trim().toLowerCase();
    return cet4WordIndex().byKey.get(key) || null;
  }

  function cet4ProgressOf(word) {
    return cet4State.progress[String(word || "").toLowerCase()] || null;
  }

  function cet4TodayNewCount() {
    const today = cet4Today();
    return Object.keys(cet4State.progress).filter(
      (key) => cet4State.progress[key] && cet4State.progress[key].introducedDate === today
    ).length;
  }

  function cet4IsMastered(progress) {
    return Boolean(progress) && (progress.mastered || progress.stage >= CET4_MASTERED_STAGE);
  }

  function cet4IsDue(progress) {
    if (!progress || cet4IsMastered(progress)) return false;
    return String(progress.nextReviewDate) <= cet4Today();
  }

  function cet4DueWords() {
    return cet4AllWords()
      .filter((word) => cet4IsDue(cet4ProgressOf(word.word)))
      .sort((a, b) => {
        const pa = cet4ProgressOf(a.word);
        const pb = cet4ProgressOf(b.word);
        const dateCmp = String(pa.nextReviewDate).localeCompare(String(pb.nextReviewDate));
        if (dateCmp !== 0) return dateCmp;
        return (pb.wrongCount || 0) - (pa.wrongCount || 0);
      });
  }

  function cet4MasteredCount() {
    return cet4AllWords().filter((word) => cet4IsMastered(cet4ProgressOf(word.word))).length;
  }

  function cet4StarredCount() {
    return Object.keys(cet4State.progress).filter((key) => cet4State.progress[key].starred).length;
  }

  function cet4CalcStreak() {
    let cursor = cet4Today();
    if (!cet4State.activity[cursor]) cursor = cet4AddDays(cursor, -1);
    let streak = 0;
    let guard = 0;
    while (cet4State.activity[cursor] && guard < 3650) {
      streak += 1;
      cursor = cet4AddDays(cursor, -1);
      guard += 1;
    }
    return streak;
  }

  function cet4RecordActivity(kind, amount) {
    const today = cet4Today();
    const inc = Math.max(1, Number(amount) || 1);
    const activity = cet4State.activity[today] || { newWords: 0, reviews: 0, quizzes: 0, minutes: 0 };
    if (kind === "new") activity.newWords += inc;
    else if (kind === "review") activity.reviews += inc;
    else if (kind === "quiz") activity.quizzes += inc;
    else if (kind === "minutes") activity.minutes += inc;
    cet4State.activity[today] = activity;
    cet4State.checkin.lastDate = today;
    cet4SaveState();
  }

  /**
   * 首次展示某个新词时登记进度：stage 0，明天进行第 1 次艾宾浩斯复习。
   * 已存在的进度绝不会被覆盖。
   */
  function cet4EnsureIntroduced(word) {
    const key = String(word || "").toLowerCase();
    if (!key) return null;
    let progress = cet4State.progress[key];
    if (!progress) {
      progress = {
        stage: 0,
        nextReviewDate: cet4AddDays(cet4Today(), CET4_STAGE_INTERVALS[0]),
        wrongCount: 0,
        starred: false,
        mastered: false,
        introducedDate: cet4Today(),
        lastReviewDate: "",
        correctCount: 0,
        totalReviews: 0,
      };
      cet4State.progress[key] = progress;
      cet4RecordActivity("new");
      cet4SaveState();
    }
    return progress;
  }

  function cet4SetStar(word, starred) {
    const progress = cet4EnsureIntroduced(word);
    if (!progress) return;
    progress.starred = Boolean(starred);
    cet4SaveState();
  }

  /**
   * 认识：推进到下一艾宾浩斯周期；到 30 天阶段后标记为已掌握。
   */
  function cet4AdvanceWord(word) {
    const progress = cet4EnsureIntroduced(word);
    if (!progress) return;
    const today = cet4Today();
    progress.correctCount = (progress.correctCount || 0) + 1;
    progress.totalReviews = (progress.totalReviews || 0) + 1;
    progress.lastReviewDate = today;
    if (progress.stage >= CET4_MASTERED_STAGE - 1) {
      progress.stage = CET4_MASTERED_STAGE;
      progress.mastered = true;
      progress.nextReviewDate = cet4AddDays(today, CET4_MASTERED_REVIEW_DAYS);
    } else {
      const nextStage = progress.stage + 1;
      progress.stage = nextStage;
      progress.nextReviewDate = cet4AddDays(today, CET4_STAGE_INTERVALS[nextStage]);
      progress.mastered = false;
    }
    cet4RecordActivity("review");
    cet4SaveState();
  }

  /**
   * 模糊：重置到第 1 阶，1 天后复查。
   */
  function cet4FuzzyWord(word) {
    const progress = cet4EnsureIntroduced(word);
    if (!progress) return;
    progress.stage = 0;
    progress.mastered = false;
    progress.lastReviewDate = cet4Today();
    progress.nextReviewDate = cet4AddDays(cet4Today(), CET4_STAGE_INTERVALS[0]);
    progress.totalReviews = (progress.totalReviews || 0) + 1;
    cet4RecordActivity("review");
    cet4SaveState();
  }

  /**
   * 不认识：标星、错误次数 +1，并立即回到今日待复习队列。
   */
  function cet4MarkUnknown(word) {
    const progress = cet4EnsureIntroduced(word);
    if (!progress) return;
    progress.stage = 0;
    progress.mastered = false;
    progress.wrongCount = (progress.wrongCount || 0) + 1;
    progress.starred = true;
    progress.lastReviewDate = cet4Today();
    progress.nextReviewDate = cet4Today();
    cet4RecordActivity("review");
    cet4SaveState();
  }

  function cet4BuildQueue() {
    const all = cet4AllWords();
    const due = [];
    const fresh = [];
    all.forEach((word) => {
      const progress = cet4ProgressOf(word.word);
      if (!progress) fresh.push(word);
      else if (cet4IsDue(progress)) due.push(word);
    });
    due.sort((a, b) => {
      const pa = cet4ProgressOf(a.word);
      const pb = cet4ProgressOf(b.word);
      const cmp = String(pa.nextReviewDate).localeCompare(String(pb.nextReviewDate));
      return cmp !== 0 ? cmp : (pb.wrongCount || 0) - (pa.wrongCount || 0);
    });
    const goal = cet4State.settings.dailyGoal;
    const remaining = Math.max(0, goal - cet4TodayNewCount());
    const queue = due.concat(fresh.slice(0, remaining));
    return queue.map((word) => ({ word }));
  }

  function cet4Shuffle(list) {
    const arr = list.slice();
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function cet4BuildPracticePool(limit) {
    const size = Math.max(4, Number(limit) || 10);
    const queue = cet4BuildQueue().map((item) => item.word);
    if (queue.length >= size) return queue.slice(0, size);
    const seen = new Set(queue.map((w) => w.word.toLowerCase()));
    const extras = cet4Shuffle(cet4AllWords().filter((w) => !seen.has(w.word.toLowerCase())));
    return queue.concat(extras.slice(0, size - queue.length));
  }

  // ==================== 离线发音 & Web Audio 机械键音 ====================

  // 优先挑选清晰、自然的英语语音；本地语音包优先，其次才是联网语音。
  const CET4_VOICE_HINT = /(natural|neural|premium|enhanced|siri|samantha|aria|jenny|guy|ryan|sonia|libby|hazel|george|allison|ava|tom|zira|mark|google)/i;
  let cet4VoiceCache = [];
  let cet4VoicesBound = false;
  let cet4SpeechToken = 0;
  let cet4AutoSpeakEpoch = 0;

  function cet4RefreshVoices() {
    try {
      const synth = window.speechSynthesis;
      cet4VoiceCache = synth && typeof synth.getVoices === "function" ? synth.getVoices() || [] : [];
    } catch (err) {
      cet4VoiceCache = [];
    }
    return cet4VoiceCache;
  }

  function cet4BindVoices() {
    if (cet4VoicesBound) return;
    cet4VoicesBound = true;
    const synth = window.speechSynthesis;
    if (!synth) return;
    cet4RefreshVoices();
    if (typeof synth.addEventListener === "function") {
      synth.addEventListener("voiceschanged", cet4RefreshVoices);
    }
  }

  function cet4PickVoice(voices, lang) {
    if (!Array.isArray(voices) || !voices.length) return null;
    const target = String(lang || "en-US").toLowerCase();
    const family = target.slice(0, 2);
    let best = null;
    let bestScore = -1;
    voices.forEach((voice) => {
      const code = String(voice.lang || "").replace("_", "-").toLowerCase();
      if (!code) return;
      let score = 0;
      if (code === target) score += 100;
      else if (code.indexOf(family) === 0) score += 48;
      else if (code.indexOf("en") === 0) score += 12;
      else return;
      if (voice.localService) score += 22;
      if (voice.default) score += 5;
      if (CET4_VOICE_HINT.test(String(voice.name || ""))) score += 30;
      if (/^en-(us|gb)$/i.test(code)) score += 6;
      if (score > bestScore) {
        bestScore = score;
        best = voice;
      }
    });
    return best;
  }

  function cet4CancelSpeech() {
    cet4SpeechToken += 1;
    try {
      const synth = window.speechSynthesis;
      if (synth && typeof synth.cancel === "function") synth.cancel();
    } catch (err) {
      // 忽略：取消朗读失败不应影响学习流程。
    }
  }

  function cet4PlaySpeechFallbackChime() {
    try {
      const audio = window.CapybaraArcadeAudio;
      if (audio && typeof audio.playUiChime === "function") audio.playUiChime("click");
    } catch (err) {
      // 提示音不可用时静默降级。
    }
  }

  function cet4SpeechFallback(message) {
    const now = Date.now();
    if (!cet4Runtime.speechWarnedAt || now - cet4Runtime.speechWarnedAt > 8000) {
      cet4Runtime.speechWarnedAt = now;
      cet4Toast(message || "这台设备暂时没有可用的英语语音包，先听一声提示音吧 🎧");
    }
    cet4PlaySpeechFallbackChime();
  }

  /**
   * 纯离线浏览器朗读封装：优先 en-US / en-GB 清晰自然语音，取消旧语音防叠音。
   * 系统没有语音包时给出柔和提示并播放清脆 UI 音效。
   */
  function speakWord(word, accent) {
    const text = String(word == null ? "" : word).trim();
    if (!text) return false;
    const synth = window.speechSynthesis;
    const Utterance = window.SpeechSynthesisUtterance;
    if (!synth || typeof Utterance !== "function" || typeof synth.speak !== "function") {
      cet4SpeechFallback("当前浏览器不支持离线语音，已用提示音代替发音 🎧");
      return false;
    }
    cet4BindVoices();
    const lang = accent === "en-GB" || (!accent && cet4State.settings.accent === "en-GB")
      ? "en-GB"
      : "en-US";
    const token = ++cet4SpeechToken;
    try {
      // 先取消上一条，避免快速切词时叠音。
      if (typeof synth.cancel === "function") synth.cancel();
      if (synth.paused && typeof synth.resume === "function") synth.resume();

      const speakWith = (voices) => {
        if (token !== cet4SpeechToken) return;
        const utterance = new Utterance(text);
        utterance.lang = lang;
        utterance.rate = 0.92;
        utterance.pitch = 1;
        utterance.volume = 1;
        const chosen = cet4PickVoice(voices, lang);
        if (chosen) {
          utterance.voice = chosen;
          if (chosen.lang) utterance.lang = String(chosen.lang).replace("_", "-");
        }
        utterance.onerror = (event) => {
          const reason = event && event.error;
          if (reason === "canceled" || reason === "interrupted") return;
          cet4SpeechFallback("语音播放失败，已用提示音代替发音 🎧");
        };
        synth.speak(utterance);
      };

      const voices = cet4RefreshVoices();
      if (voices.length) {
        speakWith(voices);
      } else {
        // 有些浏览器在首次调用后才异步公布语音包，给引擎一个极短的准备时间。
        window.setTimeout(() => {
          if (token !== cet4SpeechToken) return;
          const lateVoices = cet4RefreshVoices();
          if (lateVoices.length) speakWith(lateVoices);
          else cet4SpeechFallback("这台设备暂时没有可用的英语语音包，先听一声提示音吧 🎧");
        }, 220);
      }
      return true;
    } catch (err) {
      cet4SpeechFallback("语音播放失败，已用提示音代替发音 🎧");
      return false;
    }
  }

  // 兼容模块内既有调用点。
  function cet4Speak(text, accent) {
    return speakWord(text, accent);
  }

  let cet4AudioCtx = null;
  let cet4NoiseBuffer = null;

  function cet4GetAudioCtx() {
    if (cet4AudioCtx) {
      if (cet4AudioCtx.state === "suspended") cet4AudioCtx.resume().catch(() => {});
      return cet4AudioCtx;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    try {
      cet4AudioCtx = new Ctx();
      return cet4AudioCtx;
    } catch (err) {
      return null;
    }
  }

  function cet4BuildNoiseBuffer(ctx) {
    if (cet4NoiseBuffer && cet4NoiseBuffer.sampleRate === ctx.sampleRate) return cet4NoiseBuffer;
    const length = Math.max(1, Math.floor(ctx.sampleRate * 0.055));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      const decay = Math.pow(1 - i / length, 2.4);
      data[i] = (Math.random() * 2 - 1) * decay;
    }
    cet4NoiseBuffer = buffer;
    return buffer;
  }

  /**
   * 纯 Web Audio 合成机械键盘「咔哒」声，不依赖任何音频文件。
   */
  function cet4PlayKeySound(isError) {
    if (!cet4State.settings.keySound) return;
    const ctx = cet4GetAudioCtx();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const noise = ctx.createBufferSource();
      noise.buffer = cet4BuildNoiseBuffer(ctx);
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = isError ? 620 : 1750;
      filter.Q.value = 0.9;
      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.0001, now);
      noiseGain.gain.exponentialRampToValueAtTime(isError ? 0.16 : 0.11, now + 0.002);
      noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
      noise.connect(filter);
      filter.connect(noiseGain);
      noiseGain.connect(ctx.destination);
      noise.start(now);
      noise.stop(now + 0.06);

      const thump = ctx.createOscillator();
      const thumpGain = ctx.createGain();
      thump.type = isError ? "sawtooth" : "triangle";
      thump.frequency.setValueAtTime(isError ? 150 : 210, now);
      thump.frequency.exponentialRampToValueAtTime(isError ? 75 : 105, now + 0.045);
      thumpGain.gain.setValueAtTime(0.055, now);
      thumpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
      thump.connect(thumpGain);
      thumpGain.connect(ctx.destination);
      thump.start(now);
      thump.stop(now + 0.055);
    } catch (err) {
      // 音频节点创建失败时不影响背词
    }
  }

  // ==================== 界面渲染：样式、页面骨架与仪表盘 ====================

  const CET4_STYLE_ID = "cet4StudyStyles";

  const CET4_TABS = [
    { id: "flashcard", icon: "🃏", label: "艾宾浩斯闪卡", short: "闪卡" },
    { id: "typing", icon: "⌨️", label: "Qwerty 键盘跟打", short: "跟打" },
    { id: "quiz", icon: "📝", label: "四选一快测", short: "快测" },
    { id: "dict", icon: "🔍", label: "实时查词 · 生词本", short: "查词" },
    { id: "quotes", icon: "✨", label: "四级高分好句", short: "好句" },
  ];

  const CET4_STYLES = `
    #cet4StudyRoot { --cet4-gap: 14px; }
    #cet4StudyRoot .cet4-shell {
      display: grid; gap: var(--cet4-gap); color: var(--text); line-height: 1.55;
      min-width: 0; font-size: 14px;
    }
    #cet4StudyRoot .cet4-shell *, #cet4StudyRoot .cet4-shell *::before,
    #cet4StudyRoot .cet4-shell *::after { box-sizing: border-box; }
    #cet4StudyRoot :is(h2, h3, h4, p) { margin: 0; }
    #cet4StudyRoot .cet4-hero {
      position: relative; overflow: hidden; display: flex; align-items: center;
      justify-content: space-between; gap: clamp(14px, 3vw, 28px);
      padding: clamp(18px, 3vw, 28px); border: 1px solid var(--border);
      border-radius: var(--radius-xl, 22px);
      background: linear-gradient(132deg, var(--surface-strong) 0%, var(--surface) 56%, var(--accent-soft) 150%);
      box-shadow: var(--shadow-sm);
    }
    #cet4StudyRoot .cet4-hero::after {
      content: ""; position: absolute; right: -70px; top: -90px; width: 260px; height: 260px;
      border-radius: 50%; background: radial-gradient(circle, var(--accent-soft), transparent 68%);
      pointer-events: none; opacity: .85;
    }
    #cet4StudyRoot .cet4-hero-main { position: relative; z-index: 1; display: grid; gap: 7px; min-width: 0; }
    #cet4StudyRoot .cet4-eyebrow {
      font-size: 11px; font-weight: 800; letter-spacing: .18em; color: var(--accent-deep, var(--accent));
      text-transform: uppercase;
    }
    #cet4StudyRoot .cet4-hero h2 {
      font-size: clamp(1.4rem, 3.4vw, 2rem); letter-spacing: -.01em; line-height: 1.2;
    }
    #cet4StudyRoot .cet4-hero-desc { color: var(--text-muted); max-width: 680px; font-size: 13.5px; }
    #cet4StudyRoot .cet4-hero-chips { display: flex; flex-wrap: wrap; gap: 7px; margin-top: 3px; }
    #cet4StudyRoot .cet4-hero-lulu {
      position: relative; z-index: 1; flex: 0 0 auto; width: clamp(74px, 12vw, 108px);
      aspect-ratio: 1; border-radius: 50%; overflow: hidden;
      border: 4px solid var(--surface-strong); box-shadow: var(--shadow);
      background: var(--surface-soft); transform: rotate(3deg);
    }
    #cet4StudyRoot .cet4-hero-lulu img { width: 100%; height: 100%; object-fit: cover; display: block; }
    #cet4StudyRoot .cet4-stats {
      display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 9px;
    }
    #cet4StudyRoot .cet4-stat {
      display: grid; gap: 2px; padding: 12px 14px; border: 1px solid var(--border);
      border-radius: var(--radius-md, 12px); background: var(--surface); min-width: 0;
      box-shadow: var(--shadow-sm);
    }
    #cet4StudyRoot .cet4-stat-label {
      display: flex; align-items: center; gap: 5px; font-size: 11.5px;
      font-weight: 700; color: var(--text-muted); white-space: nowrap;
    }
    #cet4StudyRoot .cet4-stat-value {
      font-size: clamp(1.25rem, 2.2vw, 1.6rem); font-weight: 850;
      font-variant-numeric: tabular-nums; line-height: 1.2;
    }
    #cet4StudyRoot .cet4-stat-value small { font-size: 11px; font-weight: 700; color: var(--text-muted); }
    #cet4StudyRoot .cet4-stat-bar {
      height: 4px; border-radius: 99px; background: var(--surface-soft); overflow: hidden;
    }
    #cet4StudyRoot .cet4-stat-bar > span {
      display: block; height: 100%; border-radius: inherit;
      background: linear-gradient(90deg, var(--accent), var(--accent-deep, var(--accent)));
      transition: width .3s ease;
    }
    #cet4StudyRoot .cet4-settings {
      display: flex; flex-wrap: wrap; align-items: center; gap: 9px 14px;
      padding: 10px 14px; border: 1px solid var(--border); border-radius: var(--radius-md, 12px);
      background: var(--surface); font-size: 12.5px;
    }
    #cet4StudyRoot .cet4-settings label { display: inline-flex; align-items: center; gap: 6px; color: var(--text-muted); font-weight: 650; }
    #cet4StudyRoot .cet4-settings select {
      font: inherit; font-weight: 700; color: var(--text); border: 1px solid var(--border);
      border-radius: 8px; background: var(--surface-strong); padding: 4px 7px; cursor: pointer;
    }
    #cet4StudyRoot .cet4-switch { cursor: pointer; user-select: none; }
    #cet4StudyRoot .cet4-switch input { accent-color: var(--accent); width: 15px; height: 15px; cursor: pointer; }
    #cet4StudyRoot .cet4-settings-spacer { flex: 1 1 auto; }
    #cet4StudyRoot .cet4-tabs {
      display: flex; gap: 6px; overflow-x: auto; padding: 6px; scrollbar-width: thin;
      border: 1px solid var(--border); border-radius: var(--radius-pill, 999px);
      background: var(--surface);
    }
    #cet4StudyRoot .cet4-tab {
      flex: 0 0 auto; display: inline-flex; align-items: center; gap: 7px;
      padding: 9px 14px; border: 1px solid transparent; border-radius: var(--radius-pill, 999px);
      background: transparent; color: var(--text-muted); font: inherit; font-weight: 750;
      white-space: nowrap; cursor: pointer; transition: background .18s ease, color .18s ease;
    }
    #cet4StudyRoot .cet4-tab:hover { background: var(--surface-soft); color: var(--text); }
    #cet4StudyRoot .cet4-tab.is-active {
      background: var(--accent); border-color: var(--accent); color: #fffaf4;
      box-shadow: 0 6px 16px rgba(124, 72, 34, .18);
    }
    #cet4StudyRoot .cet4-tab-count {
      min-width: 19px; padding: 0 5px; border-radius: 99px; font-size: 10.5px; line-height: 18px;
      text-align: center; background: var(--surface-strong); color: var(--accent-deep, var(--accent));
    }
    #cet4StudyRoot .cet4-tab.is-active .cet4-tab-count { background: rgba(255, 255, 255, .26); color: #fffaf4; }
    #cet4StudyRoot .cet4-panel { min-width: 0; animation: cet4PanelIn .22s ease both; }
    #cet4StudyRoot .cet4-card {
      border: 1px solid var(--border); border-radius: var(--radius-xl, 22px);
      background: var(--surface); padding: clamp(14px, 2.6vw, 22px);
      box-shadow: var(--shadow-sm); min-width: 0;
    }
    #cet4StudyRoot .cet4-panel-head {
      display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between;
      gap: 10px; margin-bottom: 14px;
    }
    #cet4StudyRoot .cet4-panel-head h3 { font-size: clamp(1.1rem, 2.2vw, 1.35rem); line-height: 1.25; }
    #cet4StudyRoot .cet4-panel-head p { color: var(--text-muted); font-size: 12.5px; margin-top: 3px; }
    #cet4StudyRoot .cet4-kicker {
      display: block; font-size: 10.5px; font-weight: 800; letter-spacing: .16em;
      color: var(--accent-deep, var(--accent)); text-transform: uppercase; margin-bottom: 4px;
    }
    #cet4StudyRoot .cet4-pills { display: flex; flex-wrap: wrap; gap: 6px; }
    #cet4StudyRoot .cet4-pill {
      display: inline-flex; align-items: center; gap: 4px; padding: 4px 9px;
      border: 1px solid var(--border); border-radius: var(--radius-pill, 999px);
      background: var(--surface-strong); color: var(--text-muted); font-size: 11.5px; font-weight: 700;
      white-space: nowrap;
    }
    #cet4StudyRoot .cet4-pill.is-accent { border-color: var(--accent); color: var(--accent-deep, var(--accent)); }
    #cet4StudyRoot .cet4-pill.is-success { border-color: var(--success); color: var(--success); }
    #cet4StudyRoot .cet4-pill.is-danger { border-color: var(--danger); color: var(--danger); }
    #cet4StudyRoot .cet4-btn {
      display: inline-flex; align-items: center; justify-content: center; gap: 6px;
      padding: 9px 14px; border: 1px solid var(--border); border-radius: 10px;
      background: var(--surface-strong); color: var(--text); font: inherit; font-weight: 750;
      cursor: pointer; transition: transform .12s ease, border-color .18s ease, background .18s ease;
      white-space: nowrap;
    }
    #cet4StudyRoot .cet4-btn:hover:not(:disabled) { border-color: var(--accent); transform: translateY(-1px); }
    #cet4StudyRoot .cet4-btn:active:not(:disabled) { transform: translateY(0) scale(.985); }
    #cet4StudyRoot .cet4-btn:disabled { opacity: .48; cursor: not-allowed; }
    #cet4StudyRoot .cet4-btn.is-primary {
      border-color: var(--accent); background: var(--accent); color: #fffaf4;
      box-shadow: 0 6px 14px rgba(124, 72, 34, .16);
    }
    #cet4StudyRoot .cet4-btn.is-success { border-color: var(--success); color: var(--success); background: var(--surface-strong); }
    #cet4StudyRoot .cet4-btn.is-danger { border-color: var(--danger); color: var(--danger); background: var(--surface-strong); }
    #cet4StudyRoot .cet4-btn.is-ghost { border-color: transparent; background: transparent; color: var(--text-muted); }
    #cet4StudyRoot .cet4-btn.is-ghost:hover { background: var(--surface-soft); color: var(--text); }
    #cet4StudyRoot .cet4-btn.is-sm { padding: 6px 9px; font-size: 12px; border-radius: 8px; }
    #cet4StudyRoot .cet4-speak-btn {
      border-color: var(--accent); color: var(--accent-deep, var(--accent));
      background: var(--surface-strong);
    }
    #cet4StudyRoot .cet4-speak-btn:hover:not(:disabled) { background: var(--accent-soft); }
    #cet4StudyRoot .cet4-speak-btn:active:not(:disabled) { transform: translateY(0) scale(.97); }
    #cet4StudyRoot .cet4-autospeak-toggle { color: var(--text-muted); }
    #cet4StudyRoot .cet4-autospeak-toggle.is-on {
      border-color: var(--success); color: var(--success); background: var(--surface-strong);
    }
    #cet4StudyRoot .cet4-autospeak-toggle.is-off { border-color: var(--border); color: var(--text-muted); }
    #cet4StudyRoot .cet4-icon-btn {
      display: inline-flex; align-items: center; justify-content: center; width: 32px; height: 32px;
      padding: 0; border: 1px solid var(--border); border-radius: 9px;
      background: var(--surface-strong); color: var(--text); font-size: 15px; cursor: pointer;
      transition: border-color .18s ease, transform .12s ease;
    }
    #cet4StudyRoot .cet4-icon-btn:hover { border-color: var(--accent); transform: translateY(-1px); }
    #cet4StudyRoot .cet4-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
    #cet4StudyRoot .cet4-row.is-center { justify-content: center; }
    #cet4StudyRoot .cet4-muted { color: var(--text-muted); font-size: 12.5px; }
    #cet4StudyRoot .cet4-empty {
      display: grid; place-items: center; gap: 8px; padding: clamp(26px, 5vw, 46px) 16px;
      border: 1px dashed var(--border-strong); border-radius: var(--radius-lg, 16px);
      background: var(--surface-soft); text-align: center; color: var(--text-muted);
    }
    #cet4StudyRoot .cet4-empty .cet4-empty-emoji { font-size: 2.4rem; line-height: 1; }
    #cet4StudyRoot .cet4-empty strong { color: var(--text); font-size: 1rem; }
    #cet4StudyRoot .cet4-progress {
      height: 7px; border-radius: 99px; background: var(--surface-soft);
      overflow: hidden; border: 1px solid var(--border);
    }
    #cet4StudyRoot .cet4-progress > span {
      display: block; height: 100%; border-radius: inherit;
      background: linear-gradient(90deg, var(--accent), var(--accent-deep, var(--accent)));
      transition: width .28s ease;
    }
    /* ---------- 闪卡 ---------- */
    #cet4StudyRoot .cet4-flash-stage { display: grid; gap: 13px; }
    #cet4StudyRoot .cet4-flashcard {
      position: relative; display: grid; align-content: center; gap: 9px;
      min-height: clamp(260px, 38vh, 340px); padding: clamp(18px, 4vw, 30px);
      text-align: center; cursor: pointer; user-select: none;
      border: 1px dashed var(--border-strong); border-radius: 20px;
      background:
        radial-gradient(circle at 50% 0%, var(--accent-soft), transparent 64%),
        var(--surface-strong);
      transition: border-color .2s ease, box-shadow .2s ease, transform .2s ease;
    }
    #cet4StudyRoot .cet4-flashcard:hover { border-color: var(--accent); box-shadow: var(--shadow-sm); }
    #cet4StudyRoot .cet4-flashcard.is-revealed { border-style: solid; }
    #cet4StudyRoot .cet4-flash-meta {
      position: absolute; inset: 12px 14px auto; display: flex; align-items: center;
      justify-content: space-between; gap: 8px; color: var(--text-muted); font-size: 11.5px;
    }
    #cet4StudyRoot .cet4-flash-word {
      font-size: clamp(2.1rem, 6.5vw, 3.5rem); font-weight: 850; letter-spacing: .01em;
      line-height: 1.12; overflow-wrap: anywhere; margin-top: 16px;
    }
    #cet4StudyRoot .cet4-flash-phonetic { color: var(--text-muted); font-size: 14px; font-weight: 600; }
    #cet4StudyRoot .cet4-flash-pos {
      display: inline-block; padding: 1px 7px; margin-right: 5px; border-radius: 6px;
      background: var(--accent-soft); color: var(--accent-deep, var(--accent));
      font-size: 12px; font-weight: 800;
    }
    #cet4StudyRoot .cet4-flash-meaning { font-size: clamp(1.05rem, 2.6vw, 1.3rem); font-weight: 700; }
    #cet4StudyRoot .cet4-flash-example {
      max-width: 700px; margin: 2px auto 0; font-size: 13px; color: var(--text-muted);
      overflow-wrap: anywhere;
    }
    #cet4StudyRoot .cet4-flash-example em { color: var(--text); font-style: normal; font-weight: 650; }
    #cet4StudyRoot .cet4-reveal-hint {
      display: inline-flex; align-items: center; gap: 6px; margin: 8px auto 0;
      padding: 6px 12px; border-radius: 99px; background: var(--surface-soft);
      color: var(--text-muted); font-size: 12px; font-weight: 700;
    }
    #cet4StudyRoot .cet4-rate-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 9px; }
    #cet4StudyRoot .cet4-rate-btn {
      display: grid; gap: 1px; justify-items: center; padding: 11px 8px;
      border: 1px solid var(--border); border-radius: 12px; background: var(--surface-strong);
      color: var(--text); font: inherit; font-weight: 800; cursor: pointer;
      transition: border-color .18s ease, transform .12s ease, background .18s ease;
    }
    #cet4StudyRoot .cet4-rate-btn small { font-size: 10.5px; font-weight: 600; color: var(--text-muted); }
    #cet4StudyRoot .cet4-rate-btn:hover:not(:disabled) { transform: translateY(-1px); border-color: var(--accent); }
    #cet4StudyRoot .cet4-rate-btn:disabled { opacity: .5; cursor: not-allowed; }
    #cet4StudyRoot .cet4-rate-btn[data-cet4-rate="unknown"]:hover:not(:disabled) { border-color: var(--danger); }
    #cet4StudyRoot .cet4-rate-btn[data-cet4-rate="known"]:hover:not(:disabled) { border-color: var(--success); }
    #cet4StudyRoot .cet4-flash-tools { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; }
    /* ---------- 跟打 ---------- */
    #cet4StudyRoot .cet4-type-stage { display: grid; gap: 14px; }
    #cet4StudyRoot .cet4-type-prompt {
      display: grid; gap: 6px; justify-items: center; padding: 14px 12px 10px;
      border: 1px solid var(--border); border-radius: 16px; background: var(--surface-strong);
      text-align: center;
    }
    #cet4StudyRoot .cet4-type-meaning { font-size: clamp(1rem, 2.4vw, 1.2rem); font-weight: 750; }
    #cet4StudyRoot .cet4-type-word {
      display: flex; flex-wrap: wrap; justify-content: center; gap: 1px;
      font-family: ui-monospace, "Cascadia Code", Consolas, monospace;
      font-size: clamp(1.7rem, 5.5vw, 2.7rem); font-weight: 800; letter-spacing: .12em;
      line-height: 1.25; margin-top: 2px;
    }
    #cet4StudyRoot .cet4-type-ch {
      color: var(--text-muted); border-bottom: 3px solid transparent; padding: 0 1px;
      transition: color .1s ease, border-color .1s ease;
    }
    #cet4StudyRoot .cet4-type-ch.is-done { color: var(--success); }
    #cet4StudyRoot .cet4-type-ch.is-current {
      color: var(--accent); border-bottom-color: var(--accent);
      background: var(--accent-soft); border-radius: 4px 4px 0 0;
      animation: cet4CurrentPulse 1.1s ease-in-out infinite;
    }
    #cet4StudyRoot .cet4-type-input {
      width: 100%; padding: 12px 16px; border: 2px solid var(--border); border-radius: 12px;
      background: var(--surface-strong); color: var(--text); font: inherit;
      font-family: ui-monospace, Consolas, monospace; font-size: 1.05rem; letter-spacing: .06em;
      text-align: center; outline: none; transition: border-color .16s ease, box-shadow .16s ease;
    }
    #cet4StudyRoot .cet4-type-input:focus {
      border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-soft);
    }
    #cet4StudyRoot .cet4-type-input.is-error { border-color: var(--danger); animation: cet4Shake .28s ease; }
    #cet4StudyRoot .cet4-type-feedback { min-height: 20px; text-align: center; font-size: 12.5px; font-weight: 700; color: var(--text-muted); }
    #cet4StudyRoot .cet4-type-feedback.is-error { color: var(--danger); }
    #cet4StudyRoot .cet4-type-feedback.is-success { color: var(--success); }
    #cet4StudyRoot .cet4-keyboard {
      display: grid; gap: 6px; padding: 11px 8px; border: 1px solid var(--border);
      border-radius: 14px; background: var(--surface-soft); overflow-x: auto;
    }
    #cet4StudyRoot .cet4-keyrow { display: flex; justify-content: center; gap: 5px; min-width: max-content; margin-inline: auto; }
    #cet4StudyRoot .cet4-key {
      min-width: 34px; padding: 9px 0; border: 1px solid var(--border); border-radius: 7px;
      background: var(--surface-strong); color: var(--text-muted); font: inherit;
      font-family: ui-monospace, Consolas, monospace; font-size: 13px; font-weight: 700;
      text-align: center; cursor: pointer; box-shadow: 0 2px 0 var(--border);
      transition: background .1s ease, color .1s ease, transform .1s ease;
    }
    #cet4StudyRoot .cet4-key:hover { border-color: var(--accent); }
    #cet4StudyRoot .cet4-key.is-next {
      background: var(--accent); border-color: var(--accent); color: #fffaf4;
      box-shadow: 0 2px 0 var(--accent-deep, var(--accent)); transform: translateY(-1px);
    }
    #cet4StudyRoot .cet4-key.is-pressed { transform: translateY(2px); box-shadow: none; }
    #cet4StudyRoot .cet4-key.is-wide { min-width: 88px; font-size: 11.5px; }
    #cet4StudyRoot .cet4-type-stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
    #cet4StudyRoot .cet4-type-stat {
      padding: 8px 10px; border: 1px solid var(--border); border-radius: 10px;
      background: var(--surface-strong); text-align: center;
    }
    #cet4StudyRoot .cet4-type-stat b { display: block; font-size: 1.05rem; font-variant-numeric: tabular-nums; }
    #cet4StudyRoot .cet4-type-stat span { font-size: 10.5px; color: var(--text-muted); font-weight: 700; }
    /* ---------- 快测 ---------- */
    #cet4StudyRoot .cet4-quiz-box { display: grid; gap: 14px; }
    #cet4StudyRoot .cet4-quiz-question {
      display: grid; gap: 6px; justify-items: center; padding: clamp(16px, 3vw, 22px) 14px;
      border: 1px solid var(--border); border-radius: 16px; background: var(--surface-strong);
      text-align: center;
    }
    #cet4StudyRoot .cet4-quiz-prompt {
      font-size: clamp(1.3rem, 3.6vw, 1.85rem); font-weight: 850; line-height: 1.25;
      overflow-wrap: anywhere;
    }
    #cet4StudyRoot .cet4-quiz-options { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 9px; }
    #cet4StudyRoot .cet4-option {
      display: flex; align-items: flex-start; gap: 9px; padding: 12px 13px; text-align: left;
      border: 1px solid var(--border); border-radius: 12px; background: var(--surface-strong);
      color: var(--text); font: inherit; cursor: pointer; line-height: 1.45;
      transition: border-color .16s ease, background .16s ease, transform .12s ease;
    }
    #cet4StudyRoot .cet4-option:hover:not(:disabled) { border-color: var(--accent); transform: translateY(-1px); }
    #cet4StudyRoot .cet4-option:disabled { cursor: default; }
    #cet4StudyRoot .cet4-option-key {
      flex: 0 0 auto; display: inline-grid; place-items: center; width: 21px; height: 21px;
      border-radius: 6px; background: var(--surface-soft); color: var(--text-muted);
      font-size: 11px; font-weight: 800;
    }
    #cet4StudyRoot .cet4-option.is-correct { border-color: var(--success); background: rgba(62, 154, 87, .12); }
    #cet4StudyRoot .cet4-option.is-correct .cet4-option-key { background: var(--success); color: #fff; }
    #cet4StudyRoot .cet4-option.is-wrong { border-color: var(--danger); background: rgba(217, 83, 79, .1); }
    #cet4StudyRoot .cet4-option.is-wrong .cet4-option-key { background: var(--danger); color: #fff; }
    #cet4StudyRoot .cet4-quiz-explain {
      display: grid; gap: 4px; padding: 11px 13px; border-left: 3px solid var(--accent);
      border-radius: 0 10px 10px 0; background: var(--surface-soft); font-size: 12.5px;
    }
    #cet4StudyRoot .cet4-checkin {
      display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between;
      gap: 10px; padding: 12px 14px; border: 1px solid var(--border);
      border-radius: 14px; background: linear-gradient(120deg, var(--surface-strong), var(--accent-soft));
    }
    #cet4StudyRoot .cet4-checkin-nums { display: flex; flex-wrap: wrap; gap: 8px 16px; }
    #cet4StudyRoot .cet4-checkin-nums b { font-variant-numeric: tabular-nums; }
    #cet4StudyRoot .cet4-checkin-nums span { color: var(--text-muted); font-size: 11.5px; font-weight: 700; }
    /* ---------- 查词 ---------- */
    #cet4StudyRoot .cet4-dict-toolbar { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-bottom: 11px; }
    #cet4StudyRoot .cet4-search-wrap { position: relative; flex: 1 1 230px; min-width: 0; }
    #cet4StudyRoot .cet4-search-wrap .cet4-search-icon {
      position: absolute; left: 10px; top: 50%; transform: translateY(-50%);
      color: var(--text-muted); font-size: 13px; pointer-events: none;
    }
    #cet4StudyRoot .cet4-search {
      width: 100%; padding: 9px 12px 9px 31px; border: 1px solid var(--border); border-radius: 10px;
      background: var(--surface-strong); color: var(--text); font: inherit; outline: none;
      transition: border-color .16s ease, box-shadow .16s ease;
    }
    #cet4StudyRoot .cet4-search:focus { border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-soft); }
    #cet4StudyRoot .cet4-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 11px; }
    #cet4StudyRoot .cet4-chip {
      display: inline-flex; align-items: center; gap: 5px; padding: 5px 10px;
      border: 1px solid var(--border); border-radius: 99px; background: var(--surface-strong);
      color: var(--text-muted); font: inherit; font-size: 12px; font-weight: 700;
      cursor: pointer; transition: border-color .16s ease, background .16s ease, color .16s ease;
    }
    #cet4StudyRoot .cet4-chip:hover { border-color: var(--accent); color: var(--text); }
    #cet4StudyRoot .cet4-chip.is-active {
      border-color: var(--accent); background: var(--accent); color: #fffaf4;
    }
    #cet4StudyRoot .cet4-word-list { display: grid; gap: 9px; }
    #cet4StudyRoot .cet4-word-card {
      display: grid; gap: 6px; padding: 12px 14px; border: 1px solid var(--border);
      border-radius: 13px; background: var(--surface-strong); min-width: 0;
      transition: border-color .16s ease, box-shadow .16s ease;
    }
    #cet4StudyRoot .cet4-word-card:hover { border-color: var(--border-strong); box-shadow: var(--shadow-sm); }
    #cet4StudyRoot .cet4-word-head { display: flex; flex-wrap: wrap; align-items: baseline; gap: 7px; }
    #cet4StudyRoot .cet4-word-head h4 { font-size: 1.08rem; letter-spacing: .01em; overflow-wrap: anywhere; }
    #cet4StudyRoot .cet4-word-phonetic { color: var(--text-muted); font-size: 12px; }
    #cet4StudyRoot .cet4-word-meaning { font-size: 13.5px; overflow-wrap: anywhere; }
    #cet4StudyRoot .cet4-word-example { color: var(--text-muted); font-size: 12.5px; overflow-wrap: anywhere; }
    #cet4StudyRoot .cet4-word-example .cet4-zh { display: block; font-size: 11.5px; margin-top: 1px; }
    #cet4StudyRoot .cet4-word-foot {
      display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between;
      gap: 7px; margin-top: 2px;
    }
    #cet4StudyRoot .cet4-word-actions { display: flex; align-items: center; gap: 5px; }
    #cet4StudyRoot .cet4-badge {
      display: inline-flex; align-items: center; gap: 3px; padding: 2px 7px;
      border: 1px solid var(--border); border-radius: 6px; background: var(--surface-soft);
      color: var(--text-muted); font-size: 10.5px; font-weight: 750; white-space: nowrap;
    }
    #cet4StudyRoot .cet4-badge.is-new { border-color: var(--blue); color: var(--blue); }
    #cet4StudyRoot .cet4-badge.is-learning { border-color: var(--accent); color: var(--accent-deep, var(--accent)); }
    #cet4StudyRoot .cet4-badge.is-due { border-color: var(--danger); color: var(--danger); }
    #cet4StudyRoot .cet4-badge.is-mastered { border-color: var(--success); color: var(--success); }
    #cet4StudyRoot .cet4-import {
      margin-top: 14px; border: 1px solid var(--border); border-radius: 13px;
      background: var(--surface-soft); overflow: hidden;
    }
    #cet4StudyRoot .cet4-import summary {
      padding: 11px 14px; cursor: pointer; font-weight: 750; font-size: 13px;
      user-select: none; list-style: none;
    }
    #cet4StudyRoot .cet4-import summary::-webkit-details-marker { display: none; }
    #cet4StudyRoot .cet4-import summary::after { content: "▾"; float: right; color: var(--text-muted); transition: transform .2s ease; }
    #cet4StudyRoot .cet4-import[open] summary::after { transform: rotate(180deg); }
    #cet4StudyRoot .cet4-import-body {
      display: grid; gap: 9px; padding: 0 14px 14px; border-top: 1px solid var(--border);
    }
    #cet4StudyRoot .cet4-import-body > :first-child { margin-top: 11px; }
    #cet4StudyRoot .cet4-textarea {
      width: 100%; min-height: 118px; resize: vertical; padding: 10px 12px;
      border: 1px solid var(--border); border-radius: 10px; background: var(--surface-strong);
      color: var(--text); font: inherit; font-size: 12.5px; line-height: 1.5; outline: none;
    }
    #cet4StudyRoot .cet4-textarea:focus { border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-soft); }
    #cet4StudyRoot .cet4-file {
      max-width: 100%; font: inherit; font-size: 12px; color: var(--text-muted);
    }
    #cet4StudyRoot .cet4-word-more { justify-content: center; padding-top: 4px; }
    /* ---------- 好句 ---------- */
    #cet4StudyRoot .cet4-quote-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
    #cet4StudyRoot .cet4-quote-card {
      position: relative; display: grid; gap: 8px; align-content: start;
      padding: 14px; border: 1px solid var(--border); border-radius: 14px;
      background: var(--surface-strong); min-width: 0;
      transition: border-color .16s ease, transform .16s ease, box-shadow .16s ease;
    }
    #cet4StudyRoot .cet4-quote-card:hover { border-color: var(--border-strong); transform: translateY(-2px); box-shadow: var(--shadow-sm); }
    #cet4StudyRoot .cet4-quote-card.is-open { border-top: 3px solid var(--accent); }
    #cet4StudyRoot .cet4-quote-card.is-arg { border-top: 3px solid var(--blue); }
    #cet4StudyRoot .cet4-quote-card.is-end { border-top: 3px solid var(--success); }
    #cet4StudyRoot .cet4-quote-card.is-trans { border-top: 3px solid #9B6BD6; }
    #cet4StudyRoot .cet4-quote-head { display: flex; align-items: center; justify-content: space-between; gap: 7px; }
    #cet4StudyRoot .cet4-quote-actions { display: flex; gap: 4px; }
    #cet4StudyRoot .cet4-quote-en {
      font-size: 13.5px; line-height: 1.62; font-weight: 650; overflow-wrap: anywhere;
      font-family: Georgia, "Times New Roman", serif;
    }
    #cet4StudyRoot .cet4-blank {
      display: inline-block; min-width: 52px; padding: 0 5px; border-bottom: 2px solid var(--accent);
      color: var(--accent-deep, var(--accent)); font-weight: 800;
    }
    #cet4StudyRoot .cet4-quote-zh { color: var(--text-muted); font-size: 12.5px; line-height: 1.6; overflow-wrap: anywhere; }
    #cet4StudyRoot .cet4-quote-tags { display: flex; flex-wrap: wrap; gap: 4px; }
    #cet4StudyRoot .cet4-tag {
      padding: 1px 6px; border-radius: 5px; background: var(--surface-soft);
      color: var(--text-muted); font-size: 10.5px; font-weight: 650;
    }
    #cet4StudyRoot .cet4-quote-form {
      display: grid; gap: 9px; margin-bottom: 12px; padding: 13px;
      border: 1px solid var(--accent); border-radius: 13px; background: var(--surface-soft);
    }
    #cet4StudyRoot .cet4-field { display: grid; gap: 4px; }
    #cet4StudyRoot .cet4-field > span { font-size: 11.5px; font-weight: 750; color: var(--text-muted); }
    #cet4StudyRoot .cet4-input, #cet4StudyRoot .cet4-select {
      width: 100%; padding: 8px 10px; border: 1px solid var(--border); border-radius: 9px;
      background: var(--surface-strong); color: var(--text); font: inherit; font-size: 13px; outline: none;
    }
    #cet4StudyRoot .cet4-input:focus, #cet4StudyRoot .cet4-select:focus {
      border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-soft);
    }
    #cet4StudyRoot .cet4-quote-form .cet4-textarea { min-height: 74px; }
    /* ---------- 完成页 ---------- */
    #cet4StudyRoot .cet4-done { display: grid; gap: 10px; justify-items: center; text-align: center; padding: clamp(22px, 5vw, 40px) 16px; }
    #cet4StudyRoot .cet4-done-emoji { font-size: clamp(2.6rem, 8vw, 4rem); line-height: 1; animation: cet4Pop .4s ease both; }
    #cet4StudyRoot .cet4-done h3 { font-size: clamp(1.15rem, 3vw, 1.5rem); }
    #cet4StudyRoot .cet4-done p { color: var(--text-muted); max-width: 540px; }
    #cet4StudyRoot .cet4-done-stats { display: flex; flex-wrap: wrap; justify-content: center; gap: 7px; }
    #cet4StudyRoot :is(button, input, select, textarea, summary):focus-visible {
      outline: 2px solid var(--accent); outline-offset: 2px;
    }
    @keyframes cet4PanelIn { from { opacity: 0; transform: translateY(5px); } to { opacity: 1; transform: none; } }
    @keyframes cet4CurrentPulse { 50% { background: transparent; } }
    @keyframes cet4Shake {
      0%, 100% { transform: translateX(0); }
      25% { transform: translateX(-5px); }
      75% { transform: translateX(5px); }
    }
    @keyframes cet4Pop { from { opacity: 0; transform: scale(.7); } to { opacity: 1; transform: scale(1); } }
    @media (max-width: 980px) {
      #cet4StudyRoot .cet4-stats { grid-template-columns: repeat(3, minmax(0, 1fr)); }
      #cet4StudyRoot .cet4-stats .cet4-stat:nth-child(4),
      #cet4StudyRoot .cet4-stats .cet4-stat:nth-child(5) { grid-column: span 1; }
    }
    @media (max-width: 760px) {
      #cet4StudyRoot .cet4-hero { align-items: flex-start; }
      #cet4StudyRoot .cet4-hero-lulu { width: 64px; border-width: 3px; }
      #cet4StudyRoot .cet4-quote-grid { grid-template-columns: minmax(0, 1fr); }
      #cet4StudyRoot .cet4-quiz-options { grid-template-columns: minmax(0, 1fr); }
      #cet4StudyRoot .cet4-stat { padding: 10px 11px; }
      #cet4StudyRoot .cet4-type-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
    @media (max-width: 520px) {
      #cet4StudyRoot .cet4-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      #cet4StudyRoot .cet4-stats .cet4-stat:last-child { grid-column: span 2; }
      #cet4StudyRoot .cet4-rate-grid { grid-template-columns: minmax(0, 1fr); }
      #cet4StudyRoot .cet4-rate-btn { grid-auto-flow: column; justify-content: center; gap: 7px; }
      #cet4StudyRoot .cet4-tab { padding: 8px 11px; }
      #cet4StudyRoot .cet4-tab .cet4-tab-label { display: none; }
      #cet4StudyRoot .cet4-tab .cet4-tab-short { display: inline; }
      #cet4StudyRoot .cet4-settings { font-size: 12px; }
      #cet4StudyRoot .cet4-type-input { font-size: 16px; }
    }
    @media (min-width: 521px) {
      #cet4StudyRoot .cet4-tab-short { display: none; }
    }
    @media (prefers-reduced-motion: reduce) {
      #cet4StudyRoot .cet4-shell *, #cet4StudyRoot .cet4-shell *::before,
      #cet4StudyRoot .cet4-shell *::after { animation-duration: .001ms !important; transition-duration: .001ms !important; }
    }
  `;

  function cet4InjectStyles() {
    if (document.getElementById(CET4_STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = CET4_STYLE_ID;
    style.textContent = CET4_STYLES;
    (document.head || document.documentElement).appendChild(style);
  }

  /**
   * 目标容器不存在时自动补一个页面 section 与侧边导航入口，保证模块可插拔。
   */
  function cet4EnsurePage() {
    let root = document.getElementById("cet4StudyRoot");
    if (!root) {
      let page = document.getElementById("page-cet4");
      if (!page) {
        page = document.createElement("section");
        page.id = "page-cet4";
        page.className = "page";
        const host =
          document.querySelector(".main-content") ||
          document.querySelector("main") ||
          document.querySelector(".app-layout") ||
          document.body;
        host.appendChild(page);
      }
      root = document.createElement("div");
      root.id = "cet4StudyRoot";
      root.style.width = "100%";
      page.appendChild(root);
    }
    if (!document.querySelector('.nav-item[data-page="cet4"]')) {
      const holder =
        document.querySelector('#navItemsLife .nav-collapse-inner') ||
        document.querySelector(".nav-collapse-inner") ||
        document.querySelector(".nav-list");
      if (holder) {
        const btn = document.createElement("button");
        btn.className = "nav-item nav-sub-item";
        btn.type = "button";
        btn.dataset.page = "cet4";
        btn.innerHTML = '<span class="nav-icon">📚</span><span class="nav-label">英语四级冲刺</span>';
        holder.appendChild(btn);
      }
    }
    return root;
  }

  function cet4TabKey() {
    if (cet4Runtime.activeTab === "study") {
      return ["flashcard", "typing", "quiz"].includes(cet4Runtime.mode) ? cet4Runtime.mode : "flashcard";
    }
    return ["dict", "quotes"].includes(cet4Runtime.activeTab) ? cet4Runtime.activeTab : "flashcard";
  }

  function cet4SetTab(key) {
    if (!CET4_TABS.some((tab) => tab.id === key)) return;
    cet4AutoSpeakEpoch += 1;
    cet4CancelSpeech();
    if (["flashcard", "typing", "quiz"].includes(key)) {
      cet4Runtime.activeTab = "study";
      cet4Runtime.mode = key;
    } else {
      cet4Runtime.activeTab = key;
    }
    cet4State.settings.activeTab = cet4Runtime.activeTab;
    cet4State.settings.mode = cet4Runtime.mode;
    cet4SaveState();
    cet4Render();
  }

  function cet4TodayActivity() {
    return cet4State.activity[cet4Today()] || { newWords: 0, reviews: 0, quizzes: 0, minutes: 0 };
  }

  function cet4StageInfo(progress) {
    if (!progress) return { label: "未学习", cls: "is-new", detail: "点击卡片开始" };
    if (cet4IsMastered(progress)) return { label: "已掌握", cls: "is-mastered", detail: "长期记忆" };
    const stage = Math.min(Math.max(0, progress.stage || 0), CET4_MASTERED_STAGE - 1);
    if (cet4IsDue(progress)) return { label: "待复习", cls: "is-due", detail: `第 ${stage + 1} 阶 · 今天到期` };
    return {
      label: `第 ${stage + 1} 阶`,
      cls: "is-learning",
      detail: `${progress.nextReviewDate || "明天"} 复习`,
    };
  }

  function cet4TagIcon(tag) {
    return (CET4_TAG_META[tag] && CET4_TAG_META[tag].icon) || "🏷️";
  }

  function cet4StatsHtml() {
    const total = cet4AllWords().length;
    const goal = Math.max(1, Number(cet4State.settings.dailyGoal) || 30);
    const newToday = cet4TodayNewCount();
    const due = cet4DueWords().length;
    const mastered = cet4MasteredCount();
    const starred = cet4StarredCount();
    const streak = cet4CalcStreak();
    const goalPct = Math.min(100, Math.round((newToday / goal) * 100));
    const masterPct = total ? Math.round((mastered / total) * 100) : 0;
    const today = cet4TodayActivity();
    return `
      <div class="cet4-stat">
        <span class="cet4-stat-label">🌱 今日新词</span>
        <span class="cet4-stat-value">${newToday}<small> / ${goal}</small></span>
        <span class="cet4-stat-bar"><span style="width:${goalPct}%"></span></span>
      </div>
      <div class="cet4-stat">
        <span class="cet4-stat-label">⏰ 今日待复习</span>
        <span class="cet4-stat-value">${due}<small> 词</small></span>
        <span class="cet4-stat-label">已完成 ${today.reviews} 次复习</span>
      </div>
      <div class="cet4-stat">
        <span class="cet4-stat-label">✅ 累计掌握</span>
        <span class="cet4-stat-value">${mastered}<small> / ${total}</small></span>
        <span class="cet4-stat-bar"><span style="width:${masterPct}%"></span></span>
      </div>
      <div class="cet4-stat">
        <span class="cet4-stat-label">🔥 连续学习</span>
        <span class="cet4-stat-value">${streak}<small> 天</small></span>
        <span class="cet4-stat-label">今日专注 ${today.minutes} 分钟</span>
      </div>
      <div class="cet4-stat">
        <span class="cet4-stat-label">⭐ 生词本</span>
        <span class="cet4-stat-value">${starred}<small> 词</small></span>
        <span class="cet4-stat-label">今日快测 ${today.quizzes} 题</span>
      </div>
    `;
  }

  function cet4RefreshStats() {
    const box = document.getElementById("cet4StatsGrid");
    if (box) box.innerHTML = cet4StatsHtml();
  }

  function cet4SettingsHtml() {
    const settings = cet4State.settings;
    const goals = CET4_DAILY_GOALS.slice();
    if (!goals.includes(Number(settings.dailyGoal))) goals.push(Number(settings.dailyGoal));
    goals.sort((a, b) => a - b);
    return `
      <div class="cet4-settings" aria-label="学习设置">
        <label>🎯 每日新词
          <select data-cet4-setting="dailyGoal" aria-label="每日新词目标">
            ${goals
              .map(
                (goal) =>
                  `<option value="${goal}"${Number(settings.dailyGoal) === Number(goal) ? " selected" : ""}>${goal} 词</option>`
              )
              .join("")}
          </select>
        </label>
        <label>🎧 发音
          <select data-cet4-setting="accent" aria-label="朗读口音">
            <option value="en-US"${settings.accent === "en-US" ? " selected" : ""}>美式 en-US</option>
            <option value="en-GB"${settings.accent === "en-GB" ? " selected" : ""}>英式 en-GB</option>
          </select>
        </label>
        <button type="button" class="cet4-btn is-sm cet4-autospeak-toggle ${settings.autoSpeak ? "is-on" : "is-off"}"
                data-cet4-action="toggle-autospeak" aria-pressed="${settings.autoSpeak}"
                title="${settings.autoSpeak ? "点击关闭自动发音" : "点击开启自动发音"}">🔊 自动发音：${settings.autoSpeak ? "开" : "关"}</button>
        <label class="cet4-switch"><input type="checkbox" data-cet4-setting="keySound"${settings.keySound ? " checked" : ""}> 机械键盘音效</label>
        <span class="cet4-settings-spacer"></span>
        <button type="button" class="cet4-btn is-ghost is-sm" data-cet4-action="reset-progress">♻️ 重置学习进度</button>
      </div>
    `;
  }

  function cet4ShellHtml() {
    const totalWords = cet4AllWords().length;
    const totalPhrases = CET4_PHRASES.length + (cet4State.phrases.custom || []).length;
    const due = cet4DueWords().length;
    const starred = cet4StarredCount();
    const customPhrases = (cet4State.phrases.custom || []).length;
    const activeKey = cet4TabKey();
    const tabCounts = {
      flashcard: due > 0 ? String(due) : "",
      typing: "",
      quiz: "",
      dict: starred > 0 ? String(starred) : "",
      quotes: customPhrases > 0 ? String(customPhrases) : "",
    };
    return `
      <div class="cet4-shell">
        <header class="cet4-hero">
          <div class="cet4-hero-main">
            <span class="cet4-eyebrow">CET-4 SPRINT · 100% 离线可用</span>
            <h2>英语四级冲刺空间</h2>
            <p class="cet4-hero-desc">艾宾浩斯遗忘曲线排程 + Qwerty 键盘肌肉记忆 + 四选一快测，配合实时查词与写作翻译好句，把碎片时间变成稳稳的分数。</p>
            <div class="cet4-hero-chips">
              <span class="cet4-pill is-accent" id="cet4HeroWordCount">📚 ${totalWords} 个词</span>
              <span class="cet4-pill">✨ ${totalPhrases} 条高分好句</span>
              <span class="cet4-pill">🧠 复习周期 1 · 2 · 4 · 7 · 15 · 30 天</span>
            </div>
          </div>
          <div class="cet4-hero-lulu">
            <img src="${CET4_LULU_IMG}" alt="陪你背单词的水豚噜噜" loading="lazy"
                 onerror="this.style.display='none';this.parentElement.textContent='🐹';this.parentElement.style.display='grid';this.parentElement.style.placeItems='center';this.parentElement.style.fontSize='2.4rem';" />
          </div>
        </header>

        <section class="cet4-stats" id="cet4StatsGrid" aria-label="学习数据概览">${cet4StatsHtml()}</section>

        ${cet4SettingsHtml()}

        <nav class="cet4-tabs" role="tablist" aria-label="四级学习功能">
          ${CET4_TABS.map((tab) => {
            const count = tabCounts[tab.id];
            return `
              <button type="button" role="tab" class="cet4-tab${activeKey === tab.id ? " is-active" : ""}"
                      aria-selected="${activeKey === tab.id}" data-cet4-action="tab" data-cet4-tab="${tab.id}">
                <span aria-hidden="true">${tab.icon}</span>
                <span class="cet4-tab-label">${tab.label}</span>
                <span class="cet4-tab-short" aria-hidden="true">${tab.short}</span>
                ${count ? `<span class="cet4-tab-count">${count}</span>` : ""}
              </button>
            `;
          }).join("")}
        </nav>

        <div class="cet4-panel" id="cet4Panel" role="tabpanel" aria-label="四级学习面板"></div>
      </div>
    `;
  }

  function cet4Render() {
    const root = cet4Runtime.root || document.getElementById("cet4StudyRoot");
    if (!root) return;
    cet4Runtime.root = root;
    root.innerHTML = cet4ShellHtml();
    cet4RenderPanel();
    cet4RefreshStats();
  }

  function cet4RenderPanel() {
    const panel = document.getElementById("cet4Panel");
    if (!panel) return;
    const key = cet4TabKey();
    if (key === "flashcard") {
      panel.innerHTML = cet4FlashcardHtml();
      cet4FlashcardEnsure();
    } else if (key === "typing") {
      panel.innerHTML = cet4TypingHtml();
      cet4TypingEnsure();
    } else if (key === "quiz") {
      panel.innerHTML = cet4QuizHtml();
      cet4QuizEnsure();
    } else if (key === "dict") {
      panel.innerHTML = cet4DictHtml();
    } else if (key === "quotes") {
      panel.innerHTML = cet4QuotesHtml();
    }
    if (key === "typing") cet4TypingFocus();
  }

  function cet4BindRoot(root) {
    if (!root || root.dataset.cet4Bound === "1") return;
    root.dataset.cet4Bound = "1";
    root.addEventListener("click", cet4OnRootClick);
    root.addEventListener("change", cet4OnRootChange);
    root.addEventListener("input", cet4OnRootInput);
    root.addEventListener("submit", cet4OnRootSubmit);
    document.addEventListener("keydown", cet4OnGlobalKeydown);
  }

  function cet4OnRootClick(event) {
    const trigger = event.target.closest("[data-cet4-action]");
    if (!trigger || !event.currentTarget.contains(trigger)) return;
    const action = trigger.getAttribute("data-cet4-action");
    if (!action) return;
    switch (action) {
      case "tab":
        cet4SetTab(trigger.getAttribute("data-cet4-tab") || "flashcard");
        break;
      case "flip":
        cet4FlashcardFlip();
        break;
      case "rate":
        cet4FlashcardRate(trigger.getAttribute("data-cet4-rate") || "known");
        break;
      case "speak": {
        const spokenText = trigger.getAttribute("data-cet4-text") || "";
        cet4Runtime.lastSpokenWord = spokenText;
        cet4Speak(spokenText, trigger.getAttribute("data-cet4-accent") || "");
        break;
      }
      case "toggle-autospeak":
        cet4ToggleAutoSpeak();
        break;
      case "star":
        cet4ToggleStar(trigger.getAttribute("data-cet4-word") || "");
        break;
      case "flash-restart":
        cet4FlashcardReset(false);
        break;
      case "flash-extra":
        cet4FlashcardReset(true);
        break;
      case "flash-goto-typing":
        cet4SetTab("typing");
        break;
      case "flash-goto-quiz":
        cet4SetTab("quiz");
        break;
      case "typing-restart":
        cet4TypingRestart();
        break;
      case "typing-skip":
        cet4TypingSkip();
        break;
      case "typing-key":
        cet4TypingVirtualKey(trigger.getAttribute("data-cet4-key") || "");
        break;
      case "typing-goto-quiz":
        cet4SetTab("quiz");
        break;
      case "quiz-answer":
        cet4QuizAnswer(Number(trigger.getAttribute("data-cet4-index")));
        break;
      case "quiz-next":
        cet4QuizNext();
        break;
      case "quiz-restart":
        cet4QuizRestart();
        break;
      case "quiz-sync":
        cet4QuizSyncCheckin();
        break;
      case "quiz-goto-flash":
        cet4SetTab("flashcard");
        break;
      case "dict-filter":
        cet4Runtime.dictFilter = trigger.getAttribute("data-cet4-filter") || "all";
        cet4Runtime.dictPage = 0;
        cet4DictRender();
        break;
      case "dict-tag":
        cet4Runtime.dictTag = trigger.getAttribute("data-cet4-tag") || "全部";
        cet4Runtime.dictPage = 0;
        cet4DictRender();
        break;
      case "dict-more":
      case "dict-prev": {
        cet4Runtime.dictPage += action === "dict-more" ? 1 : -1;
        const list = cet4DictRefreshList();
        if (list) {
          list.focus({ preventScroll: true });
          list.scrollIntoView({ block: "start" });
        }
        break;
      }
      case "dict-type":
        cet4StartTypingWithWord(trigger.getAttribute("data-cet4-word") || "");
        break;
      case "dict-import":
        cet4ImportFromTextarea();
        break;
      case "dict-export-json":
        cet4ExportWords("json");
        break;
      case "dict-export-csv":
        cet4ExportWords("csv");
        break;
      case "dict-template":
        cet4DownloadCsvTemplate();
        break;
      case "dict-clear-imported":
        cet4ClearImportedWords();
        break;
      case "quote-cat":
        cet4Runtime.quoteCategory = trigger.getAttribute("data-cet4-cat") || "全部";
        cet4QuotesRender();
        break;
      case "quote-favonly":
        cet4Runtime.quoteFavOnly = !cet4Runtime.quoteFavOnly;
        cet4QuotesRender();
        break;
      case "quote-fav":
        cet4ToggleQuoteFavorite(trigger.getAttribute("data-cet4-id") || "");
        break;
      case "quote-copy":
        cet4CopyQuote(trigger.getAttribute("data-cet4-id") || "");
        break;
      case "quote-custom-toggle":
        cet4Runtime.customFormOpen = !cet4Runtime.customFormOpen;
        cet4QuotesRender();
        break;
      case "quote-delete":
        cet4DeleteCustomQuote(trigger.getAttribute("data-cet4-id") || "");
        break;
      case "reset-progress":
        cet4ResetProgress();
        break;
      default:
        break;
    }
  }

  function cet4OnRootChange(event) {
    const target = event.target;
    if (!target || !target.getAttribute) return;
    const setting = target.getAttribute("data-cet4-setting");
    if (setting) {
      if (setting === "dailyGoal") {
        const value = Number(target.value);
        cet4State.settings.dailyGoal = CET4_DAILY_GOALS.includes(value) ? value : 30;
        cet4Runtime.flash = null;
        cet4Runtime.typing = null;
        cet4SaveState();
        cet4Toast(`每日新词目标已设为 ${cet4State.settings.dailyGoal} 词`);
        cet4Render();
      } else if (setting === "accent") {
        cet4State.settings.accent = target.value === "en-GB" ? "en-GB" : "en-US";
        cet4SaveState();
        cet4Speak("Hello, let us study for CET four.", cet4State.settings.accent);
      } else if (setting === "autoSpeak") {
        cet4State.settings.autoSpeak = Boolean(target.checked);
        cet4AutoSpeakEpoch += 1;
        cet4SaveState();
        cet4SyncAutoSpeakButtons();
        if (!cet4State.settings.autoSpeak) cet4CancelSpeech();
        cet4Toast(cet4State.settings.autoSpeak ? "已开启自动发音" : "已关闭自动发音");
      } else if (setting === "keySound") {
        cet4State.settings.keySound = Boolean(target.checked);
        cet4SaveState();
        if (cet4State.settings.keySound) cet4PlayKeySound(false);
        cet4Toast(cet4State.settings.keySound ? "已开启机械键盘音效" : "已关闭机械键盘音效");
      }
      return;
    }
    const fileRole = target.getAttribute("data-cet4-file");
    if (fileRole === "import") {
      cet4HandleImportFile(target);
      return;
    }
    const inputRole = target.getAttribute("data-cet4-input");
    if (inputRole === "quote-favonly") {
      cet4Runtime.quoteFavOnly = Boolean(target.checked);
      cet4QuotesRender();
    }
  }

  function cet4OnRootInput(event) {
    const target = event.target;
    if (!target || !target.getAttribute) return;
    const role = target.getAttribute("data-cet4-input");
    if (role === "dict-search") {
      cet4Runtime.dictQuery = target.value || "";
      cet4Runtime.dictPage = 0;
      cet4DictRefreshList();
    } else if (role === "typing") {
      cet4TypingHandleInput(target.value || "");
    }
  }

  function cet4OnRootSubmit(event) {
    const form = event.target;
    if (!form || !form.getAttribute) return;
    const role = form.getAttribute("data-cet4-form");
    if (role === "quote") {
      event.preventDefault();
      cet4AddCustomQuote(form);
    }
  }

  function cet4IsPageActive() {
    if (!cet4Runtime.mounted) return false;
    const root = cet4Runtime.root || document.getElementById("cet4StudyRoot");
    if (!root || !root.isConnected) return false;
    const page = root.closest(".page") || document.getElementById("page-cet4");
    if (page) {
      if (!page.classList.contains("active")) return false;
      return true;
    }
    return root.getClientRects().length > 0;
  }

  function cet4ReplayCurrentWord() {
    const current = cet4CurrentSpeakWord();
    if (!current || !current.word) return false;
    cet4Runtime.lastSpokenWord = current.word;
    speakWord(current.word, cet4State.settings.accent);
    return true;
  }

  function cet4OnGlobalKeydown(event) {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.isComposing) return;
    if (!cet4IsPageActive()) return;
    const target = event.target;
    if (target && target.closest) {
      if (
        target.closest(
          "input, textarea, select, [contenteditable='true'], [contenteditable=''], [role='textbox'], [role='searchbox']"
        )
      ) {
        return;
      }
    }
    if (target && target.isContentEditable) return;
    if (event.repeat) return;
    const key = cet4TabKey();
    const pressed = String(event.key || "").toLowerCase();

    // R：重听当前单词，适用于闪卡、跟打、快测，也支持词典页重听上一次发音。
    if (pressed === "r") {
      if (cet4ReplayCurrentWord()) {
        event.preventDefault();
        return;
      }
    }

    if (key === "flashcard") {
      const flash = cet4Runtime.flash;
      if (!flash || flash.done) return;
      if (event.key === " " || event.code === "Space" || event.key === "Enter") {
        // 焦点在按钮/链接上时保留浏览器默认激活行为，避免一次按键触发两个动作。
        if (target && target.closest && target.closest("button, a")) return;
        event.preventDefault();
        cet4FlashcardFlip();
      } else if (event.key === "1" || event.key === "2" || event.key === "3") {
        // 键盘快捷键是明确的评分动作：即使还没翻面，也直接完成一键打卡。
        event.preventDefault();
        cet4FlashcardRate(["unknown", "fuzzy", "known"][Number(event.key) - 1], true);
      }
    } else if (key === "typing") {
      if (pressed === "r") {
        if (cet4ReplayCurrentWord()) event.preventDefault();
      }
    } else if (key === "quiz") {
      const quiz = cet4Runtime.quiz;
      if (!quiz || quiz.finished) return;
      if (event.key === "Enter" && quiz.answered) {
        event.preventDefault();
        cet4QuizNext();
      } else if (["1", "2", "3", "4"].includes(event.key) && !quiz.answered) {
        event.preventDefault();
        cet4QuizAnswer(Number(event.key) - 1);
      }
    } else if (key === "dict" && pressed === "r" && cet4Runtime.lastSpokenWord) {
      event.preventDefault();
      cet4ReplayCurrentWord();
    }
  }

  function cet4SyncAutoSpeakButtons() {
    const root = cet4Runtime.root || document.getElementById("cet4StudyRoot");
    if (!root) return;
    const on = Boolean(cet4State.settings.autoSpeak);
    root.querySelectorAll('[data-cet4-action="toggle-autospeak"]').forEach((button) => {
      button.textContent = `🔊 自动发音：${on ? "开" : "关"}`;
      button.setAttribute("aria-pressed", String(on));
      button.classList.toggle("is-on", on);
      button.classList.toggle("is-off", !on);
      button.title = on ? "点击关闭自动发音" : "点击开启自动发音";
    });
  }

  function cet4CurrentSpeakWord() {
    const key = cet4TabKey();
    if (key === "flashcard") return cet4CurrentFlashWord();
    if (key === "typing") return cet4TypingCurrentWord();
    if (key === "quiz") {
      const question = cet4QuizCurrentQuestion();
      return question ? question.word : null;
    }
    if (key === "dict" && cet4Runtime.lastSpokenWord) return cet4GetWord(cet4Runtime.lastSpokenWord);
    return null;
  }

  function cet4ToggleAutoSpeak() {
    const on = !cet4State.settings.autoSpeak;
    cet4AutoSpeakEpoch += 1;
    cet4State.settings.autoSpeak = on;
    cet4SaveState();
    cet4SyncAutoSpeakButtons();
    if (!on) {
      cet4CancelSpeech();
      cet4Toast("自动发音已关闭，需要时点 🔊 发音即可 🔇");
      return;
    }
    const current = cet4CurrentSpeakWord();
    if (current && current.word) {
      const flash = cet4Runtime.flash;
      if (flash && !flash.done) flash.spokenIndex = flash.index;
      const typing = cet4Runtime.typing;
      if (typing && !typing.done) typing.spokenIndex = typing.index;
      cet4Runtime.lastSpokenWord = current.word;
      speakWord(current.word, cet4State.settings.accent);
      cet4Toast(`自动发音已开启，正在朗读 ${current.word} 🔊`);
    } else {
      cet4Toast("自动发音已开启：切到新词时会自动朗读 🔊");
    }
  }

  function cet4ToggleStar(word) {
    if (!word) return;
    const progress = cet4ProgressOf(word);
    const next = !(progress && progress.starred);
    cet4SetStar(word, next);
    cet4PlayKeySound(false);
    cet4Toast(next ? `已把 ${word} 加入生词本 ⭐` : `已把 ${word} 移出生词本`);
    cet4Render();
  }

  function cet4ResetProgress() {
    if (!window.confirm("确定要清空全部学习进度、掌握状态与打卡记录吗？扩展词库和高分好句摘抄会保留。")) return;
    cet4State.progress = {};
    cet4State.activity = {};
    cet4State.checkin = { lastDate: "", lastSyncedAt: "" };
    cet4Runtime.flash = null;
    cet4Runtime.typing = null;
    cet4Runtime.quiz = null;
    cet4SaveState();
    cet4Toast("学习进度已重置，重新出发吧 🐹");
    cet4Render();
  }

  // ==================== 面板通用片段 ====================

  function cet4PanelHeadHtml(kicker, title, desc, pills) {
    return `
      <div class="cet4-panel-head">
        <div>
          <span class="cet4-kicker">${kicker}</span>
          <h3>${title}</h3>
          <p>${desc}</p>
        </div>
        <div class="cet4-pills">${pills || ""}</div>
      </div>
    `;
  }

  function cet4QueueWord(entry) {
    if (!entry) return null;
    if (entry.word && typeof entry.word === "object") {
      return cet4GetWord(entry.word.word) || entry.word;
    }
    if (typeof entry.word === "string") return cet4GetWord(entry.word);
    if (typeof entry === "string") return cet4GetWord(entry);
    return null;
  }

  function cet4QueueFromWords(words) {
    return (words || []).map((word) => ({ word }));
  }

  // ==================== 艾宾浩斯闪卡 ====================

  function cet4FlashcardState() {
    let flash = cet4Runtime.flash;
    if (!flash || !Array.isArray(flash.queue)) {
      flash = cet4Runtime.flash = {
        queue: cet4BuildQueue(),
        index: 0,
        revealed: false,
        done: false,
        known: 0,
        fuzzy: 0,
        unknown: 0,
        spokenIndex: -1,
      };
    }
    if (!Number.isFinite(flash.index) || flash.index < 0) flash.index = 0;
    if (!flash.queue.length || flash.index >= flash.queue.length) flash.done = true;
    return flash;
  }

  function cet4CurrentFlashWord() {
    const flash = cet4Runtime.flash;
    if (!flash || !Array.isArray(flash.queue) || flash.done) return null;
    return cet4QueueWord(flash.queue[flash.index]);
  }

  function cet4FlashcardEnsure() {
    const flash = cet4FlashcardState();
    const current = cet4CurrentFlashWord();
    if (current) cet4EnsureIntroduced(current.word);
    if (!flash.done && current && cet4State.settings.autoSpeak && flash.spokenIndex !== flash.index) {
      flash.spokenIndex = flash.index;
      const expected = flash.index;
      const epoch = cet4AutoSpeakEpoch;
      window.setTimeout(() => {
        if (
          cet4IsPageActive() &&
          cet4State.settings.autoSpeak &&
          cet4AutoSpeakEpoch === epoch &&
          cet4Runtime.flash === flash &&
          !flash.done &&
          flash.index === expected
        ) {
          cet4Runtime.lastSpokenWord = current.word;
          cet4Speak(current.word, cet4State.settings.accent);
        }
      }, 380);
    }
  }

  function cet4FlashcardHtml() {
    const flash = cet4FlashcardState();
    const current = cet4CurrentFlashWord();
    const total = flash.queue.length;
    const completed = flash.done ? total : Math.min(flash.index, total);
    const pct = total ? Math.round((completed / total) * 100) : 0;
    const goal = Math.max(1, Number(cet4State.settings.dailyGoal) || 30);
    const due = cet4DueWords().length;
    const pills = `
      <span class="cet4-pill is-accent">🎯 今日新词 ${cet4TodayNewCount()} / ${goal}</span>
      <span class="cet4-pill${due ? " is-danger" : ""}">⏰ 待复习 ${due}</span>
    `;
    return `
      <section class="cet4-card cet4-flash-stage" aria-label="艾宾浩斯闪卡">
        ${cet4PanelHeadHtml(
          "EBINGHAUS FLASHCARDS",
          "艾宾浩斯闪卡",
          "按 1 · 2 · 4 · 7 · 15 · 30 天曲线安排复习，先回忆再揭晓，效果远好于反复浏览。",
          pills
        )}
        <div class="cet4-row" style="justify-content:space-between;">
          <span class="cet4-muted">本轮进度 ${completed} / ${total || 0}</span>
          <span class="cet4-muted">${flash.done ? "全部完成" : "空格翻面 · R 重听 · 1/2/3 一键评分"}</span>
        </div>
        <div class="cet4-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}">
          <span style="width:${pct}%"></span>
        </div>
        ${flash.done || !current ? cet4FlashcardDoneHtml(flash) : cet4FlashcardBodyHtml(flash, current)}
      </section>
    `;
  }

  function cet4FlashcardBodyHtml(flash, current) {
    const total = flash.queue.length;
    const progress = cet4ProgressOf(current.word);
    const starred = Boolean(progress && progress.starred);
    const stage = cet4StageInfo(progress);
    const revealed = Boolean(flash.revealed);
    const wordAttr = cet4Escape(current.word);
    return `
      <div
        class="cet4-flashcard${revealed ? " is-revealed" : ""}"
        data-cet4-action="flip"
        role="button"
        tabindex="0"
        aria-label="${revealed ? "隐藏释义" : "揭晓释义"}"
      >
        <div class="cet4-flash-meta">
          <span>第 ${flash.index + 1} / ${total} 张</span>
          <span>${cet4TagIcon(current.tag)} ${cet4Escape(current.tag || "通用")}</span>
        </div>
        <div class="cet4-flash-word">${wordAttr}</div>
        <div class="cet4-flash-phonetic">${cet4Escape(current.phonetic || "")}</div>
        ${
          revealed
            ? `
              <div class="cet4-flash-meaning">
                ${current.pos ? `<span class="cet4-flash-pos">${cet4Escape(current.pos)}</span>` : ""}
                ${cet4Escape(current.meaning || "（暂无释义）")}
              </div>
              ${
                current.example
                  ? `<div class="cet4-flash-example"><em>${cet4Escape(current.example)}</em>${
                      current.exampleZh ? `<br />${cet4Escape(current.exampleZh)}` : ""
                    }</div>`
                  : ""
              }
            `
            : `<span class="cet4-reveal-hint">👆 点击卡片 / 按空格揭晓释义</span>`
        }
      </div>

      <div class="cet4-rate-grid" aria-label="记忆评分">
        <button type="button" class="cet4-rate-btn" data-cet4-action="rate" data-cet4-rate="unknown" ${
          revealed ? "" : "disabled"
        }>
          😵 不认识
          <small>重置并加入生词本</small>
        </button>
        <button type="button" class="cet4-rate-btn" data-cet4-action="rate" data-cet4-rate="fuzzy" ${
          revealed ? "" : "disabled"
        }>
          🤔 有点模糊
          <small>回到第 1 阶，明天再见</small>
        </button>
        <button type="button" class="cet4-rate-btn" data-cet4-action="rate" data-cet4-rate="known" ${
          revealed ? "" : "disabled"
        }>
          😎 记住了
          <small>推进到下一复习周期</small>
        </button>
      </div>

      <div class="cet4-flash-tools">
        <div class="cet4-row">
          <button type="button" class="cet4-btn is-sm cet4-speak-btn" data-cet4-action="speak" data-cet4-text="${wordAttr}" data-cet4-accent="${cet4State.settings.accent}" title="朗读单词（快捷键 R）" aria-label="发音：${wordAttr}">🔊 发音</button>
          <button type="button" class="cet4-icon-btn" data-cet4-action="star" data-cet4-word="${wordAttr}" title="加入 / 移出生词本" aria-pressed="${starred}">${
            starred ? "⭐" : "☆"
          }</button>
          <span class="cet4-badge ${stage.cls}">${stage.label}</span>
          <span class="cet4-muted">${stage.detail}</span>
        </div>
        <div class="cet4-row">
          <button type="button" class="cet4-btn is-sm is-ghost" data-cet4-action="flash-restart">🔁 重新排队</button>
          <button type="button" class="cet4-btn is-sm" data-cet4-action="flash-extra">➕ 额外练习</button>
          <button type="button" class="cet4-btn is-sm cet4-autospeak-toggle ${cet4State.settings.autoSpeak ? "is-on" : "is-off"}"
                  data-cet4-action="toggle-autospeak" aria-pressed="${cet4State.settings.autoSpeak}"
                  title="${cet4State.settings.autoSpeak ? "点击关闭自动发音" : "点击开启自动发音"}">🔊 自动发音：${cet4State.settings.autoSpeak ? "开" : "关"}</button>
        </div>
      </div>
    `;
  }

  function cet4FlashcardDoneHtml(flash) {
    const reviewed = (flash.known || 0) + (flash.fuzzy || 0) + (flash.unknown || 0);
    const empty = !flash.queue.length;
    return `
      <div class="cet4-done">
        <div class="cet4-done-emoji">${empty ? "🌤️" : "🎉"}</div>
        <h3>${empty ? "今天的卡片已经清空啦" : "本轮闪卡复习完成！"}</h3>
        <p>${
          empty
            ? "当前没有到期复习，也没有剩余的新词额度。可以调整每日目标，或用额外练习继续巩固。"
            : "记忆就是在快要忘记的那一刻再见到它。现在去跟打或快测，把短期记忆再压紧一点。"
        }</p>
        <div class="cet4-done-stats">
          <span class="cet4-pill is-success">😎 记住了 ${flash.known || 0}</span>
          <span class="cet4-pill">🤔 模糊 ${flash.fuzzy || 0}</span>
          <span class="cet4-pill is-danger">😵 不认识 ${flash.unknown || 0}</span>
          <span class="cet4-pill is-accent">共复习 ${reviewed} 张</span>
        </div>
        <div class="cet4-row is-center">
          <button type="button" class="cet4-btn is-primary" data-cet4-action="flash-extra">➕ 再来一组</button>
          <button type="button" class="cet4-btn" data-cet4-action="flash-goto-quiz">📝 去四选一快测</button>
          <button type="button" class="cet4-btn is-ghost" data-cet4-action="flash-restart">🔁 重新排队</button>
        </div>
      </div>
    `;
  }

  function cet4FlashcardFlip() {
    const flash = cet4Runtime.flash;
    if (!flash || flash.done) return;
    flash.revealed = !flash.revealed;
    cet4PlayKeySound(false);
    cet4RenderPanel();
  }

  function cet4FlashcardRate(rate, fromShortcut) {
    const flash = cet4Runtime.flash;
    if (!flash || flash.done) return;
    const current = cet4CurrentFlashWord();
    if (!current) {
      flash.done = true;
      cet4RenderPanel();
      return;
    }
    if (!flash.revealed && !fromShortcut) {
      flash.revealed = true;
      cet4RenderPanel();
      return;
    }
    const kind = ["known", "fuzzy", "unknown"].includes(rate) ? rate : "known";
    if (kind === "known") {
      cet4AdvanceWord(current.word);
      flash.known = (flash.known || 0) + 1;
    } else if (kind === "fuzzy") {
      cet4FuzzyWord(current.word);
      flash.fuzzy = (flash.fuzzy || 0) + 1;
    } else {
      cet4MarkUnknown(current.word);
      flash.unknown = (flash.unknown || 0) + 1;
    }
    flash.index += 1;
    flash.revealed = false;
    if (flash.index >= flash.queue.length) flash.done = true;
    cet4PlayKeySound(false);
    if (kind === "unknown") cet4Toast(`已把 ${current.word} 放入生词本，稍后会再次出现 ⭐`);
    if (flash.done) cet4Toast("本轮闪卡完成，去快测检验一下成果吧 🎯");
    cet4Render();
  }

  function cet4FlashcardReset(extra) {
    const words = extra ? cet4BuildPracticePool(12) : cet4BuildQueue().map((item) => item.word);
    cet4Runtime.flash = {
      queue: cet4QueueFromWords(words),
      index: 0,
      revealed: false,
      done: words.length === 0,
      known: 0,
      fuzzy: 0,
      unknown: 0,
      spokenIndex: -1,
    };
    cet4Render();
    if (extra) cet4Toast("已加入一组额外练习词，继续加油 🐹");
  }

  // ==================== Qwerty 键盘跟打 ====================

  function cet4TypingState() {
    let typing = cet4Runtime.typing;
    if (!typing || !Array.isArray(typing.queue)) {
      let words = cet4BuildQueue().map((item) => item.word);
      if (!words.length) words = cet4BuildPracticePool(12);
      typing = cet4Runtime.typing = {
        queue: cet4QueueFromWords(words),
        index: 0,
        typed: "",
        done: words.length === 0,
        completed: 0,
        skipped: 0,
        errors: 0,
        totalKeys: 0,
        startedAt: Date.now(),
        errorActive: false,
        errorFlag: false,
        spokenIndex: -1,
      };
    }
    if (!Number.isFinite(typing.index) || typing.index < 0) typing.index = 0;
    if (!typing.queue.length || typing.index >= typing.queue.length) typing.done = true;
    return typing;
  }

  function cet4TypingCurrentWord() {
    const typing = cet4Runtime.typing;
    if (!typing || !Array.isArray(typing.queue) || typing.done) return null;
    return cet4QueueWord(typing.queue[typing.index]);
  }

  function cet4TypingEnsure() {
    const typing = cet4TypingState();
    const current = cet4TypingCurrentWord();
    if (current) cet4EnsureIntroduced(current.word);
    if (
      !typing.done &&
      current &&
      cet4State.settings.autoSpeak &&
      typing.spokenIndex !== typing.index
    ) {
      typing.spokenIndex = typing.index;
      const expected = typing.index;
      const epoch = cet4AutoSpeakEpoch;
      window.setTimeout(() => {
        if (
          cet4IsPageActive() &&
          cet4Runtime.typing === typing &&
          !typing.done &&
          typing.index === expected &&
          cet4AutoSpeakEpoch === epoch &&
          cet4State.settings.autoSpeak
        ) {
          cet4Runtime.lastSpokenWord = current.word;
          speakWord(current.word, cet4State.settings.accent);
        }
      }, 380);
    }
    return typing;
  }

  function cet4TypingAccuracy(typing) {
    if (!typing || !typing.totalKeys) return 100;
    return Math.max(0, Math.min(100, Math.round(((typing.totalKeys - typing.errors) / typing.totalKeys) * 100)));
  }

  function cet4TypingCharsHtml(word, typed) {
    const source = String(word || "");
    const input = String(typed || "");
    return source
      .split("")
      .map((ch, index) => {
        const isDone = index < input.length;
        const cls = isDone ? "is-done" : index === input.length ? "is-current" : "";
        const label = ch === " " ? "␣" : cet4Escape(ch);
        return `<span class="cet4-type-ch ${cls}">${label}</span>`;
      })
      .join("");
  }

  function cet4TypingKeyboardHtml(word, typed) {
    const target = String(word || "").toLowerCase();
    const next = target.charAt(String(typed || "").length);
    const rows = [
      "qwertyuiop".split(""),
      "asdfghjkl".split(""),
      "zxcvbnm".split(""),
    ];
    const keyHtml = (key, label, wide) => {
      const nextCls = key && key.toLowerCase() === next ? " is-next" : "";
      const keyAttr = key === " " ? " " : cet4Escape(key);
      return `<button type="button" class="cet4-key${nextCls}${wide ? " is-wide" : ""}" data-cet4-action="typing-key" data-cet4-key="${keyAttr}">${label}</button>`;
    };
    return `
      <div class="cet4-keyboard" aria-label="虚拟键盘">
        ${rows
          .map(
            (row) =>
              `<div class="cet4-keyrow">${row
                .map((key) => keyHtml(key, key.toUpperCase(), false))
                .join("")}${
                row === rows[2]
                  ? keyHtml("Backspace", "⌫ 退格", true) + keyHtml(" ", "空格", true)
                  : ""
              }</div>`
          )
          .join("")}
      </div>
    `;
  }

  function cet4TypingHtml() {
    const typing = cet4TypingEnsure();
    const current = cet4TypingCurrentWord();
    const total = typing.queue.length;
    const completed = typing.done ? total : Math.min(typing.index, total);
    const pct = total ? Math.round((completed / total) * 100) : 0;
    const accuracy = cet4TypingAccuracy(typing);
    const left = Math.max(0, total - completed);
    const pills = `
      <span class="cet4-pill is-accent">⌨️ 本轮 ${typing.completed} / ${total || 0}</span>
      <span class="cet4-pill">🎯 正确率 ${accuracy}%</span>
    `;
    const body =
      typing.done || !current
        ? cet4TypingDoneHtml(typing)
        : `
          <div class="cet4-type-stage">
            <div class="cet4-row" style="justify-content:space-between;">
              <span class="cet4-muted">第 ${typing.index + 1} / ${total} 个词</span>
              <span class="cet4-muted">照着单词逐字输入 · 输入框外按 R 重听</span>
            </div>
            <div class="cet4-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}">
              <span style="width:${pct}%"></span>
            </div>
            <div class="cet4-type-prompt">
              <span class="cet4-kicker">${cet4TagIcon(current.tag)} ${cet4Escape(current.tag || "通用")}</span>
              <div class="cet4-type-meaning">
                ${current.pos ? `<span class="cet4-flash-pos">${cet4Escape(current.pos)}</span>` : ""}
                ${cet4Escape(current.meaning || "（暂无释义）")}
              </div>
              <div class="cet4-type-word" id="cet4TypeWord" aria-label="待跟打单词">${cet4TypingCharsHtml(
                current.word,
                typing.typed
              )}</div>
              <div class="cet4-muted">${cet4Escape(current.phonetic || "")}</div>
              <div class="cet4-row is-center">
                <button type="button" class="cet4-btn is-sm cet4-speak-btn" data-cet4-action="speak"
                        data-cet4-text="${cet4Escape(current.word)}" data-cet4-accent="${cet4State.settings.accent}"
                        title="朗读单词（输入框外按 R）" aria-label="发音：${cet4Escape(current.word)}">🔊 发音</button>
                <button type="button" class="cet4-btn is-sm cet4-autospeak-toggle ${cet4State.settings.autoSpeak ? "is-on" : "is-off"}"
                        data-cet4-action="toggle-autospeak" aria-pressed="${cet4State.settings.autoSpeak}"
                        title="${cet4State.settings.autoSpeak ? "点击关闭自动发音" : "点击开启自动发音"}">🔊 自动发音：${cet4State.settings.autoSpeak ? "开" : "关"}</button>
              </div>
            </div>
            <input
              id="cet4TypeInput"
              class="cet4-type-input${typing.errorActive ? " is-error" : ""}"
              data-cet4-input="typing"
              type="text"
              value="${cet4Escape(typing.typed || "")}"
              autocomplete="off"
              autocapitalize="off"
              spellcheck="false"
              placeholder="在这里输入上方单词…"
              aria-label="跟打输入框"
            />
            <div id="cet4TypeFeedback" class="cet4-type-feedback${typing.errorActive ? " is-error" : ""}">${
              typing.errorActive ? "拼写和上方单词不一致，退格修正一下吧" : "键盘输入或点击下方虚拟键盘都可以"
            }</div>
            ${cet4TypingKeyboardHtml(current.word, typing.typed)}
            <div class="cet4-type-stats">
              <div class="cet4-type-stat"><b id="cet4TypeDone">${typing.completed}</b><span>本轮完成</span></div>
              <div class="cet4-type-stat"><b id="cet4TypeAccuracy">${accuracy}%</b><span>正确率</span></div>
              <div class="cet4-type-stat"><b id="cet4TypeErrors">${typing.errors}</b><span>错误次数</span></div>
              <div class="cet4-type-stat"><b id="cet4TypeLeft">${left}</b><span>剩余词数</span></div>
            </div>
            <div class="cet4-row" style="justify-content:space-between;">
              <button type="button" class="cet4-btn is-ghost is-sm" data-cet4-action="typing-skip">⏭ 跳过这个词</button>
              <div class="cet4-row">
                <button type="button" class="cet4-btn is-sm" data-cet4-action="typing-restart">🔁 重新开始</button>
                <button type="button" class="cet4-btn is-sm" data-cet4-action="typing-goto-quiz">📝 去快测</button>
              </div>
            </div>
          </div>
        `;
    return `
      <section class="cet4-card" aria-label="Qwerty 键盘跟打">
        ${cet4PanelHeadHtml(
          "QWERTY LEARNER",
          "Qwerty 键盘跟打",
          "让手指记住拼写：看着中文释义与字母提示逐字敲出单词，机械键盘音效可以随时在设置里关闭。",
          pills
        )}
        ${body}
      </section>
    `;
  }

  function cet4TypingDoneHtml(typing) {
    const accuracy = cet4TypingAccuracy(typing);
    return `
      <div class="cet4-done">
        <div class="cet4-done-emoji">⌨️</div>
        <h3>本轮跟打完成！</h3>
        <p>肌肉记忆来自重复。错得多的词已经记录在案，去闪卡或快测里再见面。</p>
        <div class="cet4-done-stats">
          <span class="cet4-pill is-success">✅ 完成 ${typing.completed}</span>
          <span class="cet4-pill">⏭ 跳过 ${typing.skipped}</span>
          <span class="cet4-pill${typing.errors ? " is-danger" : ""}">⌫ 错误 ${typing.errors}</span>
          <span class="cet4-pill is-accent">🎯 正确率 ${accuracy}%</span>
        </div>
        <div class="cet4-row is-center">
          <button type="button" class="cet4-btn is-primary" data-cet4-action="typing-restart">🔁 再练一轮</button>
          <button type="button" class="cet4-btn" data-cet4-action="typing-goto-quiz">📝 去四选一快测</button>
          <button type="button" class="cet4-btn is-ghost" data-cet4-action="flash-goto-flash">🃏 回到闪卡</button>
        </div>
      </div>
    `;
  }

  function cet4TypingFocus() {
    const input = document.getElementById("cet4TypeInput");
    if (!input) return;
    window.requestAnimationFrame(() => {
      try {
        input.focus({ preventScroll: true });
        const end = String(input.value || "").length;
        input.setSelectionRange(end, end);
      } catch (err) {
        // 某些浏览器不支持 setSelectionRange 时忽略即可
      }
    });
  }

  function cet4TypingRefresh() {
    const typing = cet4Runtime.typing;
    const current = cet4TypingCurrentWord();
    if (!typing || !current) return;
    const wordBox = document.getElementById("cet4TypeWord");
    if (wordBox) wordBox.innerHTML = cet4TypingCharsHtml(current.word, typing.typed);
    const input = document.getElementById("cet4TypeInput");
    if (input) {
      if (input.value !== typing.typed) input.value = typing.typed;
      input.classList.toggle("is-error", Boolean(typing.errorActive));
    }
    const feedback = document.getElementById("cet4TypeFeedback");
    if (feedback) {
      feedback.textContent = typing.errorActive
        ? "拼写和上方单词不一致，退格修正一下吧"
        : "键盘输入或点击下方虚拟键盘都可以";
      feedback.classList.toggle("is-error", Boolean(typing.errorActive));
      feedback.classList.toggle("is-success", !typing.errorActive);
    }
    const accuracy = cet4TypingAccuracy(typing);
    const setText = (id, value) => {
      const el = document.getElementById(id);
      if (el) el.textContent = String(value);
    };
    setText("cet4TypeDone", typing.completed);
    setText("cet4TypeAccuracy", `${accuracy}%`);
    setText("cet4TypeErrors", typing.errors);
    setText("cet4TypeLeft", Math.max(0, typing.queue.length - typing.index));
    const next = String(current.word || "").toLowerCase().charAt(String(typing.typed || "").length);
    document.querySelectorAll("#cet4StudyRoot .cet4-key").forEach((key) => {
      const keyValue = key.getAttribute("data-cet4-key") || "";
      key.classList.toggle("is-next", Boolean(next) && keyValue.toLowerCase() === next);
    });
  }

  function cet4TypingHandleInput(rawValue) {
    const typing = cet4Runtime.typing;
    if (!typing || typing.done) return;
    const current = cet4TypingCurrentWord();
    if (!current) return;
    const target = String(current.word || "");
    if (!target) return;
    let value = String(rawValue == null ? "" : rawValue).replace(/[\r\n]/g, "");
    if (value.length > target.length + 8) value = value.slice(0, target.length + 8);
    const previous = String(typing.typed || "");
    const grew = value.length > previous.length;
    const prefixOk = target.toLowerCase().startsWith(value.toLowerCase());
    if (grew) {
      typing.totalKeys += value.length - previous.length;
      cet4PlayKeySound(!prefixOk);
    }
    typing.typed = value;
    typing.errorActive = value.length > 0 && !prefixOk;
    if (typing.errorActive && !typing.errorFlag) {
      typing.errors += 1;
      typing.errorFlag = true;
    } else if (!typing.errorActive) {
      typing.errorFlag = false;
    }

    if (value.toLowerCase() === target.toLowerCase()) {
      typing.completed += 1;
      typing.index += 1;
      typing.typed = "";
      typing.errorActive = false;
      typing.errorFlag = false;
      cet4AdvanceWord(current.word);
      cet4PlayKeySound(false);
      if (typing.index >= typing.queue.length) {
        typing.done = true;
        cet4Toast("键盘跟打完成，肌肉记忆 +1 ⌨️");
      }
      cet4RenderPanel();
      cet4RefreshStats();
      return;
    }
    cet4TypingRefresh();
  }

  function cet4TypingVirtualKey(key) {
    const typing = cet4Runtime.typing;
    if (!typing || typing.done) return;
    const currentKey = String(key || "");
    let value = String(typing.typed || "");
    if (currentKey === "Backspace") {
      value = value.slice(0, -1);
      typing.errorActive = value.length > 0 ? !cet4TypingCurrentWord().word.toLowerCase().startsWith(value.toLowerCase()) : false;
      typing.errorFlag = typing.errorActive;
      typing.typed = value;
      cet4TypingRefresh();
      const input = document.getElementById("cet4TypeInput");
      if (input) {
        input.value = value;
        input.focus({ preventScroll: true });
      }
      return;
    }
    if (!currentKey) return;
    typing.typed = value + (currentKey === " " ? " " : currentKey);
    cet4TypingHandleInput(typing.typed);
    cet4TypingFocus();
  }

  function cet4TypingSkip() {
    const typing = cet4Runtime.typing;
    if (!typing || typing.done) return;
    typing.skipped += 1;
    typing.index += 1;
    typing.typed = "";
    typing.errorActive = false;
    typing.errorFlag = false;
    if (typing.index >= typing.queue.length) typing.done = true;
    cet4RenderPanel();
    cet4RefreshStats();
  }

  function cet4TypingRestart() {
    cet4Runtime.typing = null;
    cet4RenderPanel();
    cet4RefreshStats();
  }

  function cet4StartTypingWithWord(word) {
    const entry = cet4GetWord(word);
    if (!entry) {
      cet4Toast("没有在词库中找到这个单词");
      return;
    }
    cet4Runtime.typing = {
      queue: [{ word: entry }],
      index: 0,
      typed: "",
      done: false,
      completed: 0,
      skipped: 0,
      errors: 0,
      totalKeys: 0,
      startedAt: Date.now(),
      errorActive: false,
      errorFlag: false,
      spokenIndex: -1,
    };
    cet4SetTab("typing");
    cet4Toast(`开始跟打 ${entry.word}，慢一点也没关系 ⌨️`);
  }

  // ==================== 四选一快测 ====================

  function cet4QuizBuildQuestions() {
    const pool = cet4BuildPracticePool(CET4_QUIZ_SIZE).slice(0, CET4_QUIZ_SIZE);
    const all = cet4AllWords();
    return pool.map((word) => {
      const distractors = cet4Shuffle(
        all.filter(
          (item) =>
            item.word.toLowerCase() !== word.word.toLowerCase() &&
            String(item.meaning) !== String(word.meaning)
        )
      ).slice(0, 3);
      const options = cet4Shuffle(
        [{ text: word.meaning || "（暂无释义）", correct: true }].concat(
          distractors.map((item) => ({ text: item.meaning || "（暂无释义）", correct: false }))
        )
      );
      let answer = options.findIndex((option) => option.correct);
      if (answer < 0) answer = 0;
      return { word, options, answer };
    });
  }

  function cet4QuizState() {
    let quiz = cet4Runtime.quiz;
    if (!quiz || !Array.isArray(quiz.questions)) {
      const questions = cet4QuizBuildQuestions();
      quiz = cet4Runtime.quiz = {
        questions,
        index: 0,
        answered: false,
        selected: -1,
        score: 0,
        finished: questions.length === 0,
        startedAt: Date.now(),
      };
    }
    if (!Number.isFinite(quiz.index) || quiz.index < 0) quiz.index = 0;
    if (!quiz.questions.length || quiz.index >= quiz.questions.length) quiz.finished = true;
    return quiz;
  }

  function cet4QuizCurrentQuestion() {
    const quiz = cet4Runtime.quiz;
    if (!quiz || !Array.isArray(quiz.questions) || quiz.finished) return null;
    return quiz.questions[quiz.index] || null;
  }

  function cet4QuizEnsure() {
    const quiz = cet4QuizState();
    const current = cet4QuizCurrentQuestion();
    if (current) cet4EnsureIntroduced(current.word.word);
    return quiz;
  }

  function cet4CheckinHtml() {
    const today = cet4Today();
    const activity = cet4TodayActivity();
    const done = cet4State.checkin.lastDate === today;
    const synced = cet4State.checkin.lastSyncedAt || "";
    return `
      <div class="cet4-checkin">
        <div>
          <strong>${done ? "✅ 今日已打卡" : "🌤️ 今日待打卡"}</strong>
          <div class="cet4-muted">${
            done
              ? `打卡记录已保存在本地${synced ? ` · ${cet4Escape(synced)}` : ""}`
              : "完成一轮学习后同步一次，给坚持留个证据。"
          }</div>
        </div>
        <div class="cet4-checkin-nums">
          <span><b>${activity.newWords}</b> 新词</span>
          <span><b>${activity.reviews}</b> 复习</span>
          <span><b>${activity.quizzes}</b> 快测</span>
        </div>
        <button type="button" class="cet4-btn is-sm${done ? " is-ghost" : " is-primary"}" data-cet4-action="quiz-sync-checkin" ${
          done ? "disabled" : ""
        }>${done ? "今日已打卡" : "📌 同步打卡"}</button>
      </div>
    `;
  }

  function cet4QuizHtml() {
    const quiz = cet4QuizEnsure();
    const current = cet4QuizCurrentQuestion();
    const total = quiz.questions.length;
    const pct = total ? Math.round((Math.min(quiz.index, total) / total) * 100) : 0;
    const pills = `
      <span class="cet4-pill is-accent">📝 第 ${Math.min(quiz.index + 1, total || 1)} / ${total || 0} 题</span>
      <span class="cet4-pill is-success">✅ 得分 ${quiz.score}</span>
    `;
    return `
      <section class="cet4-card" aria-label="四选一快测">
        ${cet4PanelHeadHtml(
          "QUICK QUIZ",
          "四选一快测",
          "10 道题快速检验记忆：答对推进艾宾浩斯阶段，答错自动加入生词本并安排重练。",
          pills
        )}
        ${quiz.finished || !current ? cet4QuizDoneHtml(quiz) : cet4QuizBodyHtml(quiz, current, pct, total)}
        ${cet4CheckinHtml()}
      </section>
    `;
  }

  function cet4QuizBodyHtml(quiz, question, pct, total) {
    const word = question.word;
    const answered = Boolean(quiz.answered);
    const isCorrect = answered && quiz.selected === question.answer;
    const options = question.options
      .map((option, index) => {
        const correct = answered && index === question.answer;
        const wrong = answered && index === quiz.selected && index !== question.answer;
        return `
          <button
            type="button"
            class="cet4-option${correct ? " is-correct" : ""}${wrong ? " is-wrong" : ""}"
            data-cet4-action="quiz-answer"
            data-cet4-index="${index}"
            ${answered ? "disabled" : ""}
          >
            <span class="cet4-option-key">${index + 1}</span>
            <span>${cet4Escape(option.text)}</span>
          </button>
        `;
      })
      .join("");
    return `
      <div class="cet4-quiz-box">
        <div class="cet4-row" style="justify-content:space-between;">
          <span class="cet4-muted">第 ${quiz.index + 1} / ${total} 题</span>
          <span class="cet4-muted">键盘 1 – 4 作答 · R 重听 · Enter 下一题</span>
        </div>
        <div class="cet4-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}">
          <span style="width:${pct}%"></span>
        </div>
        <div class="cet4-quiz-question">
          <span class="cet4-kicker">${cet4TagIcon(word.tag)} ${cet4Escape(word.tag || "通用")}</span>
          <div class="cet4-quiz-prompt">${cet4Escape(word.word)}</div>
          <div class="cet4-row is-center">
            <button type="button" class="cet4-btn is-sm cet4-speak-btn" data-cet4-action="speak"
                    data-cet4-text="${cet4Escape(word.word)}" data-cet4-accent="${cet4State.settings.accent}"
                    title="朗读单词（快捷键 R）" aria-label="发音：${cet4Escape(word.word)}">🔊 发音</button>
            <span class="cet4-muted">${cet4Escape(word.phonetic || "")} · 选出最贴近的释义</span>
          </div>
        </div>
        <div class="cet4-quiz-options">${options}</div>
        ${
          answered
            ? `
              <div class="cet4-quiz-explain">
                <strong>${isCorrect ? "🎯 答对啦！" : "📌 正确答案已标出，再记一次"}</strong>
                <span>${word.pos ? `<span class="cet4-flash-pos">${cet4Escape(word.pos)}</span>` : ""}${cet4Escape(
                    word.meaning || ""
                  )}</span>
                ${word.example ? `<span class="cet4-muted">${cet4Escape(word.example)}</span>` : ""}
              </div>
            `
            : `<div class="cet4-muted" style="text-align:center;">先凭记忆作答，答完会显示例句与释义。</div>`
        }
        <div class="cet4-row" style="justify-content:space-between;">
          <button type="button" class="cet4-btn is-sm is-ghost" data-cet4-action="quiz-restart">🔁 重新抽题</button>
          <button type="button" class="cet4-btn is-primary" data-cet4-action="quiz-next" ${answered ? "" : "disabled"}>
            ${quiz.index + 1 >= total ? "📊 查看成绩" : "下一题 →"}
          </button>
        </div>
      </div>
    `;
  }

  function cet4QuizDoneHtml(quiz) {
    const total = quiz.questions.length;
    const rate = total ? Math.round((quiz.score / total) * 100) : 0;
    const emoji = rate >= 90 ? "🏆" : rate >= 70 ? "🎉" : rate >= 50 ? "💪" : "🌱";
    return `
      <div class="cet4-done">
        <div class="cet4-done-emoji">${emoji}</div>
        <h3>${total ? "本轮快测完成！" : "暂时没有可抽的题目"}</h3>
        <p>${
          total
            ? rate >= 70
              ? "状态不错，错的题已经进入生词本，下一轮会优先出现。"
              : "别急，错题已经帮你记下来了。回到闪卡再过一遍，很快就能稳住。"
            : "词库为空或暂时没有可用词条，先导入一些单词再来吧。"
        }</p>
        <div class="cet4-done-stats">
          <span class="cet4-pill is-accent">📝 共 ${total} 题</span>
          <span class="cet4-pill is-success">✅ 答对 ${quiz.score}</span>
          <span class="cet4-pill${total - quiz.score ? " is-danger" : ""}">❌ 答错 ${Math.max(0, total - quiz.score)}</span>
          <span class="cet4-pill">🎯 正确率 ${rate}%</span>
        </div>
        <div class="cet4-row is-center">
          <button type="button" class="cet4-btn is-primary" data-cet4-action="quiz-restart">🔁 再来一组</button>
          <button type="button" class="cet4-btn" data-cet4-action="quiz-goto-flash">🃏 回到闪卡</button>
          <button type="button" class="cet4-btn is-ghost" data-cet4-action="flash-goto-typing">⌨️ 去键盘跟打</button>
        </div>
      </div>
    `;
  }

  function cet4QuizAnswer(index) {
    const quiz = cet4Runtime.quiz;
    const question = cet4QuizCurrentQuestion();
    if (!quiz || !question || quiz.answered) return;
    const selected = Number(index);
    if (!Number.isInteger(selected) || selected < 0 || selected >= question.options.length) return;
    quiz.selected = selected;
    quiz.answered = true;
    const correct = selected === question.answer;
    if (correct) {
      quiz.score += 1;
      cet4AdvanceWord(question.word.word);
    } else {
      cet4MarkUnknown(question.word.word);
    }
    cet4RecordActivity("quiz");
    cet4PlayKeySound(!correct);
    if (!correct) {
      const right = question.options[question.answer];
      cet4Toast(`正确答案：${right ? right.text : question.word.meaning}`);
    }
    cet4RenderPanel();
    cet4RefreshStats();
  }

  function cet4QuizNext() {
    const quiz = cet4Runtime.quiz;
    if (!quiz || quiz.finished || !quiz.answered) return;
    if (quiz.index + 1 >= quiz.questions.length) {
      quiz.finished = true;
      quiz.answered = false;
      cet4Toast("快测完成，成绩已记录 📊");
    } else {
      quiz.index += 1;
      quiz.answered = false;
      quiz.selected = -1;
    }
    cet4RenderPanel();
    cet4RefreshStats();
  }

  function cet4QuizRestart() {
    cet4Runtime.quiz = null;
    cet4RenderPanel();
    cet4RefreshStats();
  }

  function cet4QuizSyncCheckin() {
    const today = cet4Today();
    cet4State.checkin.lastDate = today;
    cet4State.checkin.lastSyncedAt = new Date().toLocaleString("zh-CN", { hour12: false });
    cet4SaveState();
    cet4PlayKeySound(false);
    cet4Toast("今日学习打卡已同步，坚持就是胜利 📌");
    cet4RenderPanel();
    cet4RefreshStats();
  }

  // ==================== 实时查词 · 生词本 ====================

  function cet4DictTags() {
    const map = new Map();
    Object.keys(CET4_TAG_META).forEach((tag) => map.set(tag, CET4_TAG_META[tag].order || 0));
    cet4AllWords().forEach((word) => {
      const tag = word.tag || "通用";
      if (!map.has(tag)) map.set(tag, 99);
    });
    return Array.from(map.keys()).sort((a, b) => {
      const orderA = map.get(a) || 0;
      const orderB = map.get(b) || 0;
      return orderA === orderB ? a.localeCompare(b, "zh-CN") : orderA - orderB;
    });
  }

  function cet4DictFilteredWords() {
    const query = String(cet4Runtime.dictQuery || "").trim().toLowerCase();
    const filter = cet4Runtime.dictFilter || "all";
    const tag = cet4Runtime.dictTag || "全部";
    const index = cet4WordIndex();
    if (!index.sortedWords) {
      index.sortedWords = index.words.slice().sort((a, b) => a.word.localeCompare(b.word, "en"));
    }
    if (!query && filter === "all" && tag === "全部") return index.sortedWords;

    return index.sortedWords.filter((word) => {
      if (tag !== "全部" && (word.tag || "通用") !== tag) return false;
      if (filter !== "all") {
        const progress = cet4ProgressOf(word.word);
        if (filter === "unlearned" && progress) return false;
        if (filter === "starred" && !(progress && progress.starred)) return false;
        if (filter === "due" && !cet4IsDue(progress)) return false;
        if (filter === "mastered" && !cet4IsMastered(progress)) return false;
      }
      return !query ||
        word.word.toLowerCase().includes(query) ||
        String(word.meaning).toLowerCase().includes(query) ||
        String(word.example).toLowerCase().includes(query) ||
        String(word.exampleZh).toLowerCase().includes(query) ||
        String(word.tag).toLowerCase().includes(query);
    });
  }

  function cet4DictTagChipsHtml() {
    return ["全部", ...cet4DictTags()]
      .map((tag) => {
        const icon = tag === "全部" ? "🏷️" : cet4TagIcon(tag);
        return `<button type="button" class="cet4-chip${
          (cet4Runtime.dictTag || "全部") === tag ? " is-active" : ""
        }" data-cet4-action="dict-tag" data-cet4-tag="${cet4Escape(tag)}">${icon} ${cet4Escape(tag)}</button>`;
      })
      .join("");
  }

  function cet4DictHtml() {
    const filters = CET4_FILTERS.map(
      (item) =>
        `<button type="button" class="cet4-chip${
          (cet4Runtime.dictFilter || "all") === item.id ? " is-active" : ""
        }" data-cet4-action="dict-filter" data-cet4-filter="${item.id}">${item.icon} ${item.label}</button>`
    ).join("");
    const importedCount = (cet4State.importedWords || []).length;
    const words = cet4DictFilteredWords();
    return `
      <section class="cet4-card" aria-label="实时查词与生词本">
        ${cet4PanelHeadHtml(
          "DICTIONARY",
          "实时查词 · 生词本",
          "内置词库全量检索，按学习阶段筛选生词；也支持 JSON / CSV 扩展词表导入导出，完全离线。",
          `<span class="cet4-pill is-accent" id="cet4DictTotal">📚 词库 ${cet4AllWords().length}</span>
           <span class="cet4-pill">⭐ 生词 ${cet4StarredCount()}</span>
           <span class="cet4-pill">📥 扩展 ${importedCount}</span>`
        )}
        <div class="cet4-dict-toolbar">
          <div class="cet4-search-wrap">
            <span class="cet4-search-icon" aria-hidden="true">🔍</span>
            <input
              type="search"
              class="cet4-search"
              data-cet4-input="dict-search"
              value="${cet4Escape(cet4Runtime.dictQuery || "")}"
              placeholder="搜索单词、释义、例句或分类…"
              aria-label="搜索词库"
            />
          </div>
          <button type="button" class="cet4-btn is-sm" data-cet4-action="dict-export-json">⬇️ 导出 JSON</button>
          <button type="button" class="cet4-btn is-sm" data-cet4-action="dict-export-csv">⬇️ 导出 CSV</button>
        </div>
        <div class="cet4-chips" id="cet4DictFilters" aria-label="学习阶段筛选">${filters}</div>
        <div class="cet4-chips" id="cet4DictTags" aria-label="词库分类筛选">${cet4DictTagChipsHtml()}</div>
        <div class="cet4-row" style="justify-content:space-between;margin-bottom:9px;">
          <span class="cet4-muted" id="cet4DictCount">共 ${words.length} 个词条</span>
          <span class="cet4-muted">${cet4Runtime.dictQuery ? "搜索中 · 清空输入可恢复全部" : "点击 🔊 发音，⭐ 收集生词，⌨️ 直接跟打"}</span>
        </div>
        <div class="cet4-word-list" id="cet4DictList" tabindex="-1">${cet4DictListHtml(words)}</div>
        <details class="cet4-import">
          <summary>📥 扩展词库：导入 JSON / CSV，或导出备份</summary>
          <div class="cet4-import-body">
            <p class="cet4-muted">
              支持 JSON 数组、带 words 字段的 JSON 对象，以及 CSV / TSV。CSV 表头可用
              word, phonetic, pos, meaning, example, exampleZh, tag（也支持中文表头）。
            </p>
            <textarea class="cet4-textarea" data-cet4-import-text placeholder='粘贴 JSON 或 CSV，例如：
word,phonetic,pos,meaning,example,exampleZh,tag
resilient,/rɪˈzɪliənt/,adj.,有韧性的,She is resilient in the face of setbacks.,她在挫折面前很有韧性。,心理'></textarea>
            <div class="cet4-row">
              <input type="file" class="cet4-file" data-cet4-file="import" accept=".json,.csv,.tsv,.txt" aria-label="选择词库文件" />
              <button type="button" class="cet4-btn is-primary is-sm" data-cet4-action="dict-import">导入文本框内容</button>
              <button type="button" class="cet4-btn is-sm" data-cet4-action="dict-template">下载 CSV 模板</button>
              <button type="button" class="cet4-btn is-sm is-danger" data-cet4-action="dict-clear-imported" ${
                importedCount ? "" : "disabled"
              }>清空扩展词（${importedCount}）</button>
            </div>
          </div>
        </details>
      </section>
    `;
  }

  function cet4DictWordCardHtml(word) {
    const progress = cet4ProgressOf(word.word);
    const stage = cet4StageInfo(progress);
    const starred = Boolean(progress && progress.starred);
    const wordAttr = cet4Escape(word.word);
    return `
      <article class="cet4-word-card">
        <div class="cet4-word-head">
          <h4>${wordAttr}</h4>
          <span class="cet4-word-phonetic">${cet4Escape(word.phonetic || "")}</span>
          <span class="cet4-badge ${stage.cls}">${stage.label}</span>
          ${word.source === "imported" ? `<span class="cet4-badge">📥 扩展</span>` : ""}
        </div>
        <div class="cet4-word-meaning">
          ${word.pos ? `<span class="cet4-flash-pos">${cet4Escape(word.pos)}</span>` : ""}
          ${cet4Escape(word.meaning || "（暂无释义）")}
        </div>
        ${
          word.example
            ? `<div class="cet4-word-example">${cet4Escape(word.example)}${
                word.exampleZh ? `<span class="cet4-zh">${cet4Escape(word.exampleZh)}</span>` : ""
              }</div>`
            : ""
        }
        <div class="cet4-word-foot">
          <div class="cet4-pills">
            <span class="cet4-pill">${cet4TagIcon(word.tag)} ${cet4Escape(word.tag || "通用")}</span>
            <span class="cet4-pill">${stage.detail}</span>
          </div>
          <div class="cet4-word-actions">
            <button type="button" class="cet4-btn is-sm cet4-speak-btn" data-cet4-action="speak"
                    data-cet4-text="${wordAttr}" data-cet4-accent="${cet4State.settings.accent}"
                    title="朗读 ${wordAttr}" aria-label="发音：${wordAttr}">🔊 发音</button>
            <button type="button" class="cet4-icon-btn" data-cet4-action="star" data-cet4-word="${wordAttr}" title="生词本" aria-pressed="${starred}">${
              starred ? "⭐" : "☆"
            }</button>
            <button type="button" class="cet4-btn is-sm" data-cet4-action="dict-type" data-cet4-word="${wordAttr}">⌨️ 练一下</button>
          </div>
        </div>
      </article>
    `;
  }

  function cet4DictListHtml(list) {
    const pageCount = Math.ceil(list.length / CET4_DICT_PAGE_SIZE);
    const page = Math.max(0, Math.min(cet4Runtime.dictPage, pageCount - 1));
    cet4Runtime.dictPage = page;
    if (!list.length) {
      return `
        <div class="cet4-empty">
          <span class="cet4-empty-emoji">🔍</span>
          <strong>没有找到匹配的词条</strong>
          <span>换个关键词，或把筛选条件切回「全部词条」试试。</span>
        </div>
      `;
    }
    const start = page * CET4_DICT_PAGE_SIZE;
    const end = Math.min(start + CET4_DICT_PAGE_SIZE, list.length);
    const visible = list.slice(start, end);
    const pagination = pageCount > 1
      ? `<div class="cet4-row cet4-word-more">
          ${page > 0 ? '<button type="button" class="cet4-btn" data-cet4-action="dict-prev">上一批</button>' : ""}
          <span class="cet4-muted">${start + 1}–${end} / ${list.length}</span>
          ${page + 1 < pageCount ? '<button type="button" class="cet4-btn" data-cet4-action="dict-more">查看更多</button>' : ""}
        </div>`
      : "";
    return visible.map(cet4DictWordCardHtml).join("") + pagination;
  }

  function cet4DictRefreshList() {
    const box = document.getElementById("cet4DictList");
    const list = cet4DictFilteredWords();
    if (box) box.innerHTML = cet4DictListHtml(list);
    const count = document.getElementById("cet4DictCount");
    if (count) count.textContent = `共 ${list.length} 个词条`;
    return box;
  }

  function cet4DictRender() {
    cet4RenderPanel();
  }

  function cet4NormalizeImportEntry(entry) {
    if (!entry || typeof entry !== "object") return null;
    const pick = (...keys) => {
      for (let i = 0; i < keys.length; i += 1) {
        const value = entry[keys[i]];
        if (value !== undefined && value !== null && String(value).trim() !== "") return value;
      }
      return "";
    };
    const word = String(pick("word", "Word", "单词", "词汇", "term")).trim();
    if (!word) return null;
    return {
      word: word.slice(0, 80),
      phonetic: String(pick("phonetic", "音标", "读音", "pronunciation")).trim(),
      pos: String(pick("pos", "词性", "partOfSpeech")).trim(),
      meaning: String(pick("meaning", "释义", "translation", "中文", "词义")).trim() || "（导入词条，暂无释义）",
      example: String(pick("example", "例句", "sentence")).trim(),
      exampleZh: String(pick("exampleZh", "例句翻译", "example_zh", "例句中文")).trim(),
      tag: String(pick("tag", "分类", "category")).trim() || "扩展",
    };
  }

  function cet4ParseDelimited(text, delimiter) {
    const src = String(text || "").replace(/^\uFEFF/, "");
    const rows = [];
    let row = [];
    let field = "";
    let inQuotes = false;
    for (let i = 0; i < src.length; i += 1) {
      const ch = src[i];
      if (inQuotes) {
        if (ch === '"') {
          if (src[i + 1] === '"') {
            field += '"';
            i += 1;
          } else {
            inQuotes = false;
          }
        } else {
          field += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === delimiter) {
        row.push(field);
        field = "";
      } else if (ch === "\n") {
        row.push(field);
        rows.push(row);
        row = [];
        field = "";
      } else if (ch !== "\r") {
        field += ch;
      }
    }
    if (field.length || row.length) {
      row.push(field);
      rows.push(row);
    }
    return rows.filter((cells) => cells.some((cell) => String(cell).trim() !== ""));
  }

  function cet4ParseImportText(text, sourceName) {
    const raw = String(text || "").replace(/^\uFEFF/, "").trim();
    if (!raw) return [];
    const isJson = /^[\[{]/.test(raw) || /\.json$/i.test(String(sourceName || ""));
    if (isJson) {
      let parsed = null;
      try {
        parsed = JSON.parse(raw);
      } catch (err) {
        parsed = null;
      }
      if (parsed) {
        let list = parsed;
        if (!Array.isArray(parsed) && typeof parsed === "object") {
          list = parsed.words || parsed.data || parsed.list || parsed.items || [parsed];
        }
        if (!Array.isArray(list)) list = [list];
        return list.map(cet4NormalizeImportEntry).filter(Boolean);
      }
      return [];
    }
    const delimiter = raw.indexOf("\t") !== -1 && raw.indexOf(",") === -1 ? "\t" : ",";
    const rows = cet4ParseDelimited(raw, delimiter);
    if (!rows.length) return [];
    const canonicalHeader = (value) => {
      const key = String(value || "").trim().toLowerCase().replace(/\s+/g, "");
      const map = {
        word: ["word", "单词", "词汇", "term"],
        phonetic: ["phonetic", "音标", "读音", "pronunciation"],
        pos: ["pos", "词性", "partofspeech"],
        meaning: ["meaning", "释义", "词义", "translation", "中文"],
        example: ["example", "例句", "sentence"],
        examplezh: ["examplezh", "例句翻译", "例句中文", "example_zh"],
        tag: ["tag", "分类", "category"],
      };
      const hit = Object.keys(map).find((name) => map[name].includes(key));
      return hit || "";
    };
    const first = rows[0].map(canonicalHeader);
    const hasHeader = first.includes("word") && (first.includes("meaning") || rows[0].length >= 6);
    const indexes = {
      word: 0,
      phonetic: 1,
      pos: 2,
      meaning: 3,
      example: 4,
      exampleZh: 5,
      tag: 6,
    };
    if (hasHeader) {
      first.forEach((name, index) => {
        if (name) indexes[name === "examplezh" ? "exampleZh" : name] = index;
      });
    }
    const dataRows = hasHeader ? rows.slice(1) : rows;
    return dataRows
      .map((cells) => {
        const entry = {};
        Object.keys(indexes).forEach((key) => {
          entry[key] = cells[indexes[key]] !== undefined ? String(cells[indexes[key]]).trim() : "";
        });
        return cet4NormalizeImportEntry(entry);
      })
      .filter(Boolean);
  }

  function cet4ImportWordsFromText(text, sourceName) {
    const entries = cet4ParseImportText(text, sourceName);
    if (!entries.length) {
      cet4Toast("没有解析到有效词条，请检查格式或表头后重试");
      return 0;
    }
    const map = new Map();
    (cet4State.importedWords || []).forEach((entry) => {
      if (entry && entry.word) map.set(String(entry.word).toLowerCase(), entry);
    });
    entries.forEach((entry) => {
      const key = String(entry.word).toLowerCase();
      map.set(key, Object.assign({}, map.get(key) || {}, entry));
    });
    cet4State.importedWords = Array.from(map.values());
    cet4WordCache = null;
    cet4Runtime.dictPage = 0;
    cet4SaveState();
    cet4Toast(`成功导入 ${entries.length} 个词条，词库已即时更新 📥`);
    cet4DictRender();
    return entries.length;
  }

  function cet4ImportFromTextarea() {
    const textarea = document.querySelector("#cet4StudyRoot [data-cet4-import-text]");
    if (!textarea) return;
    const text = String(textarea.value || "").trim();
    if (!text) {
      cet4Toast("请先粘贴 JSON / CSV 内容，或选择文件");
      textarea.focus();
      return;
    }
    cet4ImportWordsFromText(text, "pasted.csv");
  }

  function cet4HandleImportFile(input) {
    const file = input && input.files && input.files[0];
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      cet4Toast("文件太大啦，请导入 3MB 以内的词库文件");
      input.value = "";
      return;
    }
    const finish = (text) => {
      input.value = "";
      cet4ImportWordsFromText(text, file.name);
    };
    if (typeof file.text === "function") {
      file.text().then(finish).catch(() => {
        input.value = "";
        cet4Toast("读取文件失败，请重试或直接粘贴文本");
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => finish(String(reader.result || ""));
    reader.onerror = () => {
      input.value = "";
      cet4Toast("读取文件失败，请重试或直接粘贴文本");
    };
    reader.readAsText(file, "UTF-8");
  }

  function cet4CsvCell(value) {
    const text = String(value == null ? "" : value);
    return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  }

  function cet4DownloadText(filename, content, mime) {
    const blob = new Blob([content], { type: mime || "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    window.setTimeout(() => {
      URL.revokeObjectURL(url);
      link.remove();
    }, 1200);
  }

  function cet4ExportWords(format) {
    const words = cet4AllWords();
    const stamp = cet4Today();
    if (format === "json") {
      const content = JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          count: words.length,
          words: words.map((word) => ({
            word: word.word,
            phonetic: word.phonetic || "",
            pos: word.pos || "",
            meaning: word.meaning || "",
            example: word.example || "",
            exampleZh: word.exampleZh || "",
            tag: word.tag || "通用",
          })),
        },
        null,
        2
      );
      cet4DownloadText(`cet4-words-${stamp}.json`, content, "application/json;charset=utf-8");
    } else {
      const header = ["word", "phonetic", "pos", "meaning", "example", "exampleZh", "tag"];
      const lines = [header.join(",")].concat(
        words.map((word) =>
          header
            .map((key) => cet4CsvCell(word[key] || (key === "tag" ? "通用" : "")))
            .join(",")
        )
      );
      cet4DownloadText(`cet4-words-${stamp}.csv`, `\uFEFF${lines.join("\r\n")}`, "text/csv;charset=utf-8");
    }
    cet4PlayKeySound(false);
    cet4Toast(`已导出 ${words.length} 个词条 ⬇️`);
  }

  function cet4DownloadCsvTemplate() {
    const content = [
      "word,phonetic,pos,meaning,example,exampleZh,tag",
      "resilient,/rɪˈzɪliənt/,adj.,有韧性的,She is resilient in the face of setbacks.,她在挫折面前很有韧性。,心理",
      "sustainable,/səˈsteɪnəbl/,adj.,可持续的,We should pursue sustainable development.,我们应该追求可持续发展。,环保",
    ].join("\r\n");
    cet4DownloadText("cet4-words-template.csv", `\uFEFF${content}`, "text/csv;charset=utf-8");
    cet4Toast("CSV 模板已下载，按表头填写后即可导入 📄");
  }

  async function cet4ClearImportedWords() {
    await cet4FullWordLoad;
    const count = (cet4State.importedWords || []).length;
    if (!count) {
      cet4Toast("当前没有扩展词条");
      return;
    }
    if (!window.confirm(`确定清空 ${count} 个扩展词条吗？内置词库与高分好句不会受影响。`)) return;
    (cet4State.importedWords || []).forEach((entry) => {
      if (!entry || !entry.word) return;
      const key = String(entry.word).trim().toLowerCase();
      if (!cet4BuiltinWords.has(key)) delete cet4State.progress[key];
    });
    cet4State.importedWords = [];
    cet4WordCache = null;
    cet4SaveState();
    cet4Toast("扩展词条已清空，内置词库保持完整");
    cet4DictRender();
    cet4RefreshStats();
  }

  // ==================== 四级高分好句 ====================

  function cet4AllPhrases() {
    const custom = (cet4State.phrases.custom || [])
      .filter((item) => item && item.en && item.zh)
      .map((item) => Object.assign({}, item, { custom: true }));
    return CET4_PHRASES.concat(custom);
  }

  function cet4PhraseById(id) {
    const key = String(id || "");
    if (!key) return null;
    return cet4AllPhrases().find((phrase) => phrase.id === key) || null;
  }

  function cet4QuoteCategories() {
    const set = new Set(Object.keys(CET4_PHRASE_CATEGORY_META));
    cet4AllPhrases().forEach((phrase) => {
      if (phrase.category) set.add(phrase.category);
    });
    return Array.from(set);
  }

  function cet4FilteredPhrases() {
    const category = cet4Runtime.quoteCategory || "全部";
    const favorites = cet4State.phrases.favorites || [];
    return cet4AllPhrases().filter((phrase) => {
      if (category !== "全部" && phrase.category !== category) return false;
      if (cet4Runtime.quoteFavOnly && !favorites.includes(phrase.id)) return false;
      return true;
    });
  }

  function cet4QuoteCardHtml(phrase) {
    const meta = CET4_PHRASE_CATEGORY_META[phrase.category] || { icon: "✨", cls: "" };
    const favorites = cet4State.phrases.favorites || [];
    const isFav = favorites.includes(phrase.id);
    const tags = Array.isArray(phrase.tags) ? phrase.tags.filter(Boolean) : [];
    const idAttr = cet4Escape(phrase.id);
    const enHtml = cet4Escape(phrase.en).replace(/_{2,}/g, '<span class="cet4-blank">____</span>');
    return `
      <article class="cet4-quote-card ${meta.cls || ""}">
        <div class="cet4-quote-head">
          <span class="cet4-pill">${meta.icon} ${cet4Escape(phrase.category || "好句")}</span>
          <div class="cet4-quote-actions">
            <button type="button" class="cet4-icon-btn" data-cet4-action="quote-fav" data-cet4-id="${idAttr}" title="收藏" aria-pressed="${isFav}" aria-label="收藏好句">${
              isFav ? "⭐" : "☆"
            }</button>
            <button type="button" class="cet4-icon-btn" data-cet4-action="quote-copy" data-cet4-id="${idAttr}" title="复制" aria-label="复制好句">📋</button>
            ${
              phrase.custom
                ? `<button type="button" class="cet4-icon-btn" data-cet4-action="quote-delete" data-cet4-id="${idAttr}" title="删除我的摘抄" aria-label="删除我的摘抄">🗑️</button>`
                : ""
            }
          </div>
        </div>
        <p class="cet4-quote-en">${enHtml}</p>
        <p class="cet4-quote-zh">${cet4Escape(phrase.zh)}</p>
        ${
          tags.length
            ? `<div class="cet4-quote-tags">${tags
                .map((tag) => `<span class="cet4-tag">${cet4Escape(tag)}</span>`)
                .join("")}</div>`
            : ""
        }
      </article>
    `;
  }

  function cet4QuoteFormHtml() {
    const categories = cet4QuoteCategories();
    return `
      <form class="cet4-quote-form" data-cet4-form="quote">
        <label class="cet4-field">
          <span>分类</span>
          <select class="cet4-select" data-cet4-quote-field="category">
            ${categories
              .map((category) => `<option value="${cet4Escape(category)}">${cet4Escape(category)}</option>`)
              .join("")}
          </select>
        </label>
        <label class="cet4-field">
          <span>英文好句（用 ______ 表示可替换的填空处）</span>
          <textarea class="cet4-textarea" data-cet4-quote-field="en" required placeholder="With the rapid development of society, ______ has become a topic of heated discussion."></textarea>
        </label>
        <label class="cet4-field">
          <span>中文翻译</span>
          <textarea class="cet4-textarea" data-cet4-quote-field="zh" required placeholder="随着社会的快速发展，______已成为人们热议的话题。"></textarea>
        </label>
        <label class="cet4-field">
          <span>关键词标签（可选，用逗号分隔）</span>
          <input class="cet4-input" type="text" data-cet4-quote-field="tags" placeholder="with the rapid development of, heated discussion" />
        </label>
        <div class="cet4-row">
          <button type="submit" class="cet4-btn is-primary">💾 保存我的好句</button>
          <button type="button" class="cet4-btn" data-cet4-action="quote-custom-toggle">取消</button>
        </div>
      </form>
    `;
  }

  function cet4QuotesHtml() {
    const all = cet4AllPhrases();
    const list = cet4FilteredPhrases();
    const favorites = cet4State.phrases.favorites || [];
    const categories = ["全部"].concat(cet4QuoteCategories());
    const chips = categories
      .map((category) => {
        const count =
          category === "全部"
            ? all.length
            : all.filter((phrase) => phrase.category === category).length;
        const icon =
          category === "全部"
            ? "🌐"
            : (CET4_PHRASE_CATEGORY_META[category] && CET4_PHRASE_CATEGORY_META[category].icon) || "✨";
        return `<button type="button" class="cet4-chip${
          (cet4Runtime.quoteCategory || "全部") === category ? " is-active" : ""
        }" data-cet4-action="quote-cat" data-cet4-cat="${cet4Escape(category)}">${icon} ${cet4Escape(
          category
        )} ${count}</button>`;
      })
      .join("");
    return `
      <section class="cet4-card" aria-label="四级高分好句">
        ${cet4PanelHeadHtml(
          "WRITING & TRANSLATION",
          "四级高分好句",
          "36 条写作与翻译万能句式，收藏常用句、复制进作文，也可以把灵光一现的句子收进自己的摘抄本。",
          `<span class="cet4-pill is-accent">✨ 共 ${all.length} 条</span>
           <span class="cet4-pill">⭐ 收藏 ${favorites.length}</span>
           <span class="cet4-pill">✍️ 我的摘抄 ${(cet4State.phrases.custom || []).length}</span>`
        )}
        <div class="cet4-row" style="justify-content:space-between;margin-bottom:11px;">
          <button type="button" class="cet4-btn is-primary is-sm" data-cet4-action="quote-custom-toggle">${
            cet4Runtime.customFormOpen ? "✖️ 收起表单" : "✍️ 添加我的好句"
          }</button>
          <button type="button" class="cet4-chip${cet4Runtime.quoteFavOnly ? " is-active" : ""}" data-cet4-action="quote-favonly" aria-pressed="${
            cet4Runtime.quoteFavOnly
          }">⭐ 只看收藏</button>
        </div>
        ${cet4Runtime.customFormOpen ? cet4QuoteFormHtml() : ""}
        <div class="cet4-chips">${chips}</div>
        ${
          list.length
            ? `<div class="cet4-quote-grid">${list.map(cet4QuoteCardHtml).join("")}</div>`
            : `<div class="cet4-empty">
                 <span class="cet4-empty-emoji">✨</span>
                 <strong>${cet4Runtime.quoteFavOnly ? "还没有收藏好句" : "这个分类下暂时没有好句"}</strong>
                 <span>${cet4Runtime.quoteFavOnly ? "点开任意好句右上角的 ☆ 就能收藏。" : "换个分类，或者添加一条自己的摘抄吧。"}</span>
               </div>`
        }
      </section>
    `;
  }

  function cet4QuotesRender() {
    cet4RenderPanel();
  }

  function cet4ToggleQuoteFavorite(id) {
    const phrase = cet4PhraseById(id);
    if (!phrase) return;
    const favorites = cet4State.phrases.favorites || [];
    const index = favorites.indexOf(phrase.id);
    if (index >= 0) favorites.splice(index, 1);
    else favorites.push(phrase.id);
    cet4State.phrases.favorites = favorites;
    cet4SaveState();
    cet4PlayKeySound(false);
    cet4Toast(index >= 0 ? "已取消收藏" : "已收藏这条好句 ⭐");
    cet4QuotesRender();
  }

  function cet4FallbackCopy(text, done) {
    try {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      textarea.style.top = "-1000px";
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      const ok = document.execCommand("copy");
      textarea.remove();
      if (ok) done();
      else cet4Toast("复制失败，请手动选中文字复制");
    } catch (err) {
      cet4Toast("复制失败，请手动选中文字复制");
    }
  }

  function cet4CopyQuote(id) {
    const phrase = cet4PhraseById(id);
    if (!phrase) return;
    const text = `${phrase.en}\n${phrase.zh}`;
    const done = () => cet4Toast("好句已复制，去作文里发光吧 ✍️");
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard.writeText(text).then(done).catch(() => cet4FallbackCopy(text, done));
    } else {
      cet4FallbackCopy(text, done);
    }
  }

  function cet4AddCustomQuote(form) {
    if (!form || !form.querySelector) return;
    const read = (name) => {
      const field = form.querySelector(`[data-cet4-quote-field="${name}"]`);
      return field ? String(field.value || "").trim() : "";
    };
    const en = read("en");
    const zh = read("zh");
    if (en.length < 4 || zh.length < 2) {
      cet4Toast("英文好句和中文翻译都要填写完整哦");
      const firstEmpty = form.querySelector(
        `[data-cet4-quote-field="${en.length < 4 ? "en" : "zh"}"]`
      );
      if (firstEmpty && firstEmpty.focus) firstEmpty.focus();
      return;
    }
    const category = read("category") || "开头";
    const tags = read("tags")
      .split(/[,，;；]/)
      .map((tag) => tag.trim())
      .filter(Boolean)
      .slice(0, 8);
    const phrase = {
      id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      category,
      en: en.slice(0, 600),
      zh: zh.slice(0, 600),
      tags,
      custom: true,
      createdAt: new Date().toISOString(),
    };
    cet4State.phrases.custom = (cet4State.phrases.custom || []).concat(phrase);
    cet4Runtime.customFormOpen = false;
    cet4Runtime.quoteCategory = "全部";
    cet4SaveState();
    cet4PlayKeySound(false);
    cet4Toast("好句已加入你的摘抄本 ✍️");
    cet4QuotesRender();
  }

  function cet4DeleteCustomQuote(id) {
    const phrase = cet4PhraseById(id);
    if (!phrase || !phrase.custom) return;
    if (!window.confirm("确定删除这条我的摘抄吗？")) return;
    cet4State.phrases.custom = (cet4State.phrases.custom || []).filter((item) => item.id !== phrase.id);
    cet4State.phrases.favorites = (cet4State.phrases.favorites || []).filter((item) => item !== phrase.id);
    cet4SaveState();
    cet4Toast("已删除这条摘抄");
    cet4QuotesRender();
  }

  // ==================== 页面入口 ====================

  /**
   * 点击侧边栏「英语四级冲刺」时由 CapybaraRegistry 调用。
   * 负责注入样式、确保容器存在、绑定一次事件委托并立即渲染 5 Tab 主界面。
   */
  function initCet4Page() {
    cet4InjectStyles();
    const root = cet4EnsurePage();
    if (!root) return;
    cet4Runtime.root = root;
    cet4Runtime.mounted = true;
    const settings = cet4State.settings || {};
    cet4Runtime.activeTab = ["dict", "quotes"].includes(settings.activeTab) ? settings.activeTab : "study";
    cet4Runtime.mode = ["flashcard", "typing", "quiz"].includes(settings.mode)
      ? settings.mode
      : "flashcard";
    cet4BindRoot(root);
    cet4BindVoices();
    cet4Render();
    if (cet4TabKey() === "typing") cet4TypingFocus();
  }

  const cet4FullWordLoad = cet4LoadFullWords();

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) cet4CancelSpeech();
  });
  window.addEventListener("pagehide", cet4CancelSpeech);

  if (typeof CapybaraRegistry !== "undefined" && CapybaraRegistry && typeof CapybaraRegistry.registerPage === "function") {
    CapybaraRegistry.registerPage("cet4", initCet4Page);
  }
})();
