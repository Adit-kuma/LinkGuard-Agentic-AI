
import os
from flask import Flask, render_template, request, jsonify
from dotenv import load_dotenv
from google import genai

load_dotenv(
    dotenv_path=os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env"),
    override=True
)

app = Flask(__name__)

api_key = os.getenv("GEMINI_API_KEY")
client = genai.Client(api_key=api_key) if api_key else None


# APPROVED LOCAL TOOL
# Provides safety guidance based on detection result.

def get_security_guidance(risk_level):

    risk = risk_level.lower()

    if risk == "high":
        return [
            "Avoid entering personal information.",
            "Do not download unknown files.",
            "Verify the website through trusted sources."
        ]

    elif risk == "medium":
        return [
            "Check the website address carefully.",
            "Avoid sharing sensitive information.",
            "Verify the website before using it."
        ]

    else:
        return [
            "Continue following normal online safety practices.",
            "Check the website address before sharing information."
        ]


# AGENTIC AI WORKFLOW

def run_security_agent(data):

    if client is None:
        return "AI is not configured. Please add an approved API key."

    url = data.get("url", "")
    prediction = data.get("prediction", "Unknown")
    confidence = data.get("confidence", "Unknown")
    risk = data.get("risk_level", "Unknown")

    # Agent invokes its approved local safety tool
    guidance = get_security_guidance(risk)

    prompt = f"""
    You are a Cyber Security AI Assistant.

    Explain the following detection result.

    URL: {url}
    Detection: {prediction}
    Confidence: {confidence}
    Risk Level: {risk}

    Approved safety tool recommendations:
    {guidance}

    Instructions:
    1. Explain the result in simple English.
    2. Explain possible risks.
    3. Give the safety recommendations.
    4. Do not invent technical evidence.
    5. Do not change the ML prediction.
    6. Mention that ML detection is not a guarantee.

    Keep the answer clear and professional.
    """

    response = client.interactions.create(
        model="gemini-3.5-flash-lite",
        input=prompt
    )

    return response.output_text


@app.route("/")
def home():
    return render_template("index.html")


# URL DETECTION RESULT EXPLANATION

@app.route("/api/explain", methods=["POST"])
def explain():

    data = request.get_json()

    if not data or not data.get("url"):
        return jsonify({"error": "URL is required"}), 400

    try:
        result = run_security_agent(data)
        return jsonify({"explanation": result})

    except Exception as e:
        app.logger.exception("AI explanation failed")
        return jsonify({
            "error": "AI service is unavailable. Please try again."
        }), 500


# AI CHATBOT

@app.route("/api/chat", methods=["POST"])
def chatbot():

    data = request.get_json()
    question = data.get("question", "").strip() if data else ""

    if not question:
        return jsonify({"error": "Please enter a question"}), 400

    if client is None:
        return jsonify({"error": "AI is not configured"}), 503

    try:
        prompt = f"""
        You are a Cyber Security educational assistant.

        Answer the user's question in simple English.
        Focus on phishing awareness, website safety,
        URL security and online protection.

        Do not provide instructions for cyber attacks.

        User question: {question}
        """

        response = client.interactions.create(
            model="gemini-3.5-flash-lite",
            input=prompt
        )

        return jsonify({"answer": response.output_text})

    except Exception:
        app.logger.exception("Chatbot failed")
        return jsonify({"error": "AI service unavailable"}), 500


if __name__ == "__main__":
    app.run(debug=True)

