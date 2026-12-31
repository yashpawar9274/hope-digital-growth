import "../../gemini-assistant.css";
import GeminiAssistant from "../../gemini-assistant";
import ChatbotSettings from "../../chatbot-settings";

export default function AssistantPage() {
  return <>
    <p className="admin-section-intro">Configure the public website chatbot, then use Gemini to draft or manage portfolio and partner content.</p>
    <ChatbotSettings/>
    <p className="admin-section-intro">Review every proposed content change before confirming it.</p>
    <GeminiAssistant/>
  </>;
}
