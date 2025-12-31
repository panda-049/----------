import { SignJWT } from 'jose';

// 优先从环境变量获取 API Key (本地开发用)
const LOCAL_API_KEY = import.meta.env.VITE_ZHIPU_API_KEY;

/**
 * 在浏览器端生成 Zhipu AI 需要的 JWT Token (仅本地开发模式使用)
 */
async function generateToken(apiKey: string): Promise<string> {
  try {
    const [id, secret] = apiKey.split('.');
    
    if (!id || !secret) {
      throw new Error('Invalid API Key format');
    }

    const encoder = new TextEncoder();
    const secretKey = encoder.encode(secret);

    const payload = {
      api_key: id,
      exp: Date.now() + 3600 * 1000, // 1小时后过期
      timestamp: Date.now(),
    };

    const jwt = await new SignJWT(payload)
      .setProtectedHeader({ alg: 'HS256', sign_type: 'SIGN' })
      .sign(secretKey);

    return jwt;
  } catch (error) {
    console.error('Token generation failed:', error);
    throw error;
  }
}

/**
 * 调用 GLM-4.7 模型生成代码
 */
export async function generatePageCode(userPrompt: string, currentCode?: string): Promise<string> {
  // 系统提示词：告诉 AI 它是谁，以及输出格式的严格要求
  const systemPrompt = `
你是一个专业的前端开发专家，精通 React、HTML 和 Tailwind CSS。
你的任务是根据用户的需求，生成一个**完整、可运行的单文件 HTML 页面**。

**严格要求：**
1. **只输出 HTML 代码**，不要包含 markdown 代码块标记（如 \`\`\`html），不要包含任何解释性文字。
2. **必须使用 Tailwind CSS** (通过 CDN 引入) 来美化界面。
3. **必须适配移动端** (使用 meta viewport)。
4. 页面设计要**现代、简洁、专业**，适合销售场景。
5. 包含所有必要的 JavaScript 逻辑（直接写在 <script> 标签中），确保功能可用。
6. 使用 FontAwesome 或类似库（CDN）来添加图标（如果需要）。
7. **不要**省略代码，输出完整的 <html>...</html> 结构。

**示例结构：**
<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <script src="https://cdn.tailwindcss.com"></script>
    <title>页面标题</title>
</head>
<body class="bg-gray-50">
    <!-- 内容 -->
    <script>
        // 逻辑
    </script>
</body>
</html>
`;

  let messages = [
    { role: 'system', content: systemPrompt },
  ];

  if (currentCode) {
    messages.push({
      role: 'user',
      content: `这是当前已生成的代码：\n\n${currentCode}\n\n请根据以下修改需求，重新生成完整的、修改后的 HTML 代码：\n${userPrompt}`
    });
  } else {
    messages.push({ role: 'user', content: userPrompt });
  }

  const requestBody = {
    model: 'glm-4-plus',
    messages: messages,
    stream: false,
    temperature: 0.7,
  };

  try {
    let response;

    // 判断环境：如果有本地 Key，走本地代理；否则走 Serverless API (Vercel)
    if (LOCAL_API_KEY) {
      const token = await generateToken(LOCAL_API_KEY);
      response = await fetch('/api/zhipu/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify(requestBody),
      });
    } else {
      // 生产环境：调用 Vercel Serverless Function (Key 在后端)
      response = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
      });
    }


    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(`API Error: ${errorData.error?.message || response.statusText}`);
    }

    const data = await response.json();
    let content = data.choices?.[0]?.message?.content || '';

    // 清理可能存在的 Markdown 标记
    content = content.replace(/^```html\s*/i, '').replace(/```$/, '');
    
    return content;

  } catch (error) {
    console.error('Failed to generate code:', error);
    throw error;
  }
}
