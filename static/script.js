
// MARKDOWN RESPONSE FORMATTER

function formatAIResponse(text) {
    text = String(text || "")
        .replace(/&#x20;/gi, " ")
        .replace(/\r\n/g, "\n")
        .replace(/\\\r?\n/g, "\n")
        .replace(/\\+(?=#{1,6}\s)/g, "")
        .replace(/\\([*#`])/g, "$1");

    // Escape HTML to prevent unsafe HTML injection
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

        // Headings: supports # through ######
        const heading = line.match(/^(#{1,6})\s+(.+)$/);

        if (heading) {
            closeParagraph();
            closeList();

            const level = Math.min(heading[1].length, 3);

            html += `<h${level}>${formatInline(heading[2])}</h${level}>`;
            continue;
        }

        // Horizontal line
        if (/^---+$/.test(line)) {
            closeParagraph();
            closeList();

            html += "<hr>";
            continue;
        }

        // Ordered and unordered lists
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


// AI DETECTION EXPLANATION

async function explainURL() {
    const url = document.getElementById("url").value.trim();
    const prediction = document.getElementById("prediction").value.trim();
    const confidence = document.getElementById("confidence").value.trim();
    const risk = document.getElementById("risk").value.trim();

    const output = document.getElementById("explanation");
    const button = document.getElementById("explainButton");

    if (!url || !prediction || !confidence || !risk) {
        output.textContent = "Please fill in all fields.";
        return;
    }

    button.disabled = true;
    button.textContent = "Analyzing...";
    output.textContent = "Generating security explanation...";

    try {
        const response = await fetch("/api/explain", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                url: url,
                prediction: prediction,
                confidence: confidence,
                risk_level: risk
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.error || data.message || "Explanation request failed."
            );
        }

        const result = data.explanation || data.result || data.response;

        if (!result) {
            throw new Error("No explanation was returned by the server.");
        }

        output.innerHTML = formatAIResponse(result);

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
            body: JSON.stringify({
                question: question
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.error || data.message || "Chat request failed."
            );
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
