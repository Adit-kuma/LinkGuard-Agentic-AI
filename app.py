import os
from urllib.parse import urlsplit

from flask import Flask, render_template, request, jsonify
from dotenv import load_dotenv
from google import genai

from ml_model.predict import predict_url

load_dotenv(
    dotenv_path=os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env"),
    override=True
)

app = Flask(__name__)

api_key = os.getenv("GEMINI_API_KEY")
client = genai.Client(api_key=api_key) if api_key else None


# PROVISIONAL RISK LEVELS
# These thresholds are not independently validated.

def get_risk_level(risk_score):
    if risk_score >= 0.70:
        return "high"
    elif risk_score >= 0.40:
        return "medium"
    return "low"


# APPROVED LOCAL SAFETY GUIDANCE TOOL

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

    return [
        "Continue following normal online safety practices.",
        "Check the website address before sharing information."
    ]


# AGENTIC AI WORKFLOW

def run_security_agent(result, risk_level):

    if client is None:
        raise RuntimeError("Gemini AI is not configured.")

    guidance = get_security_guidance(risk_level)

    prompt = f"""
    You are a Cyber Security AI Assistant.

    Explain this experimental machine-learning URL detection result.

    URL: {result["url"]}
    ML Prediction: {result["prediction"]}
    Phishing Risk Score: {result["risk_score"] * 100:.2f}%
    Model Confidence: {result["confidence"] * 100:.2f}%
    Model Version: {result["model_version"]}
    Provisional Risk Level: {risk_level}

    Approved safety recommendations:
    {guidance}

    Instructions:
    1. Explain the result in simple English.
    2. Explain that this is an experimental ML prediction.
    3. Clearly state that the prediction may be incorrect.
    4. Never describe a legitimate prediction as proof that a website is safe.
    5. Do not invent technical evidence.
    6. Do not change the ML prediction.
    7. Explain that the risk thresholds are provisional.
    8. Give practical online safety recommendations.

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


# ML URL DETECTION + AI EXPLANATION

@app.route("/api/explain", methods=["POST"])
def explain():

    data = request.get_json(silent=True)

    if not data or not isinstance(data.get("url"), str):
        return jsonify({"error": "Please provide a URL."}), 400

    url = data["url"].strip()

    if not url:
        return jsonify({"error": "URL is required."}), 400

    try:
        parsed_url = urlsplit(url)

        if (
            parsed_url.scheme.lower() not in ("http", "https")
            or not parsed_url.hostname
            or any(char.isspace() for char in url)
        ):
            return jsonify({
                "error": "Enter a valid URL starting with http:// or https://."
            }), 400

        # Get prediction directly from the ML model
        result = predict_url(url)

        risk_level = get_risk_level(result["risk_score"])

        prediction_label = (
            "Phishing (experimental model prediction)"
            if result["prediction"] == "phishing"
            else "Legitimate (experimental model prediction)"
        )

        # Gemini explains the ML result
        explanation = run_security_agent(result, risk_level)

        return jsonify({
            "url": result["url"],
            "prediction": prediction_label,
            "confidence": result["confidence"],
            "risk_score": result["risk_score"],
            "risk_level": risk_level.capitalize(),
            "model_version": result["model_version"],
            "explanation": explanation
        })

    except Exception:
        app.logger.exception("URL detection or AI explanation failed")
        return jsonify({
            "error": "Detection or AI service is unavailable. Please try again."
        }), 500


# AI CHATBOT

@app.route("/api/chat", methods=["POST"])
def chatbot():

    data = request.get_json(silent=True)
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
