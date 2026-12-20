// MARKDOWN RESPONSE FORMATTER

function formatAIResponse(text) {
    text = String(text || "")
        .replace(/&#x20;/gi, " ")
        .replace(/\r\n/g, "\n")
        .replace(/\\\r?\n/g, "\n")
        .replace(/\\+(?=#{1,6}\s)/g, "")
        .replace(/\\([*#`])/g, "$1");

    let safe = text.replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);

    function formatInline(line) {
        return line
            .replace(/`([^`]+)`/g, "<code>$1</code>")
            .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
            .replace(/\*(.*?)\*/g, "<em>$1</em>");
    }

    const lines = safe.split("\n");
    let html = "";
    let paragraph = [];
    let listType = null;

    function closeParagraph() {
        if (paragraph.length) {
            html += "<p>" + paragraph.join(" ") + "</p>";
            paragraph = [];
        }
    }

    function closeList() {
        if (listType) {
            html += `</${listType}>`;
            listType = null;
        }
    }

    for (const rawLine of lines) {
        const line = rawLine.trim();

        if (!line) {
            closeParagraph();
            closeList();
            continue;
        }

        const heading = line.match(/^(#{1,6})\s+(.+)$/);

        if (heading) {
            closeParagraph();
            closeList();
            const level = Math.min(heading[1].length, 3);
            html += `<h${level}>${formatInline(heading[2])}</h${level}>`;
            continue;
        }

        if (/^---+$/.test(line)) {
            closeParagraph();
            closeList();
            html += "<hr>";
            continue;
        }

        const ordered = line.match(/^\d+\.\s+(.+)$/);
        const unordered = line.match(/^[*-]\s+(.+)$/);

        if (ordered || unordered) {
            closeParagraph();
            const type = ordered ? "ol" : "ul";

            if (listType !== type) {
                closeList();
                listType = type;
                html += `<${type}>`;
            }

            const item = ordered ? ordered[1] : unordered[1];
            html += `<li>${formatInline(item)}</li>`;
            continue;
        }

        closeList();
        paragraph.push(formatInline(line));
    }

    closeParagraph();
    closeList();

    return html;
}


// AI DETECTION EXPLANATION WITH AUTOMATIC ML PREDICTION

async function explainURL() {
    const url = document.getElementById("url").value.trim();

    const output = document.getElementById("explanation");
    const button = document.getElementById("explainButton");

    if (!url) {
        output.textContent = "Please enter a website URL.";
        return;
    }

    button.disabled = true;
    button.textContent = "Analyzing...";
    output.textContent = "ML model is analyzing the URL and Gemini is preparing an explanation...";

    try {
        const response = await fetch("/api/explain", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ url: url })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Detection request failed.");
        }

        const confidence = (data.confidence * 100).toFixed(2);
        const riskScore = (data.risk_score * 100).toFixed(2);

        const details = `
            **ML Detection Result**

            - **Prediction:** ${data.prediction}
            - **Confidence:** ${confidence}%
            - **Phishing Risk Score:** ${riskScore}%
            - **Risk Level:** ${data.risk_level}
            - **Model Version:** ${data.model_version}

            **AI Security Explanation**

            ${data.explanation}
            
            **Note:** This is an experimental ML prediction, not a verified security verdict.
        `;

        output.innerHTML = formatAIResponse(details);

    } catch (error) {
        output.textContent = "Error: " + error.message;
        console.error("Explanation error:", error);

    } finally {
        button.disabled = false;
        button.textContent = "Explain Detection Result";
    }
}


// CYBER SECURITY CHATBOT

async function askAI() {
    const question = document.getElementById("question").value.trim();

    const output = document.getElementById("answer");
    const button = document.getElementById("chatButton");

    if (!question) {
        output.textContent = "Please enter your question.";
        return;
    }

    button.disabled = true;
    button.textContent = "Thinking...";
    output.textContent = "Generating answer...";

    try {
        const response = await fetch("/api/chat", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ question: question })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Chat request failed.");
        }

        const result = data.answer || data.response || data.reply;

        if (!result) {
            throw new Error("No answer was returned by the server.");
        }

        output.innerHTML = formatAIResponse(result);

    } catch (error) {
        output.textContent = "Error: " + error.message;
        console.error("Chatbot error:", error);

    } finally {
        button.disabled = false;
        button.textContent = "Ask AI";
    }
}
