import "../../gemini-assistant.css";
import GeminiAssistant from "../../gemini-assistant";

export default function AssistantPage() {
  return <>
    <p className="admin-section-intro">Ask Gemini to draft or manage portfolio and partner content. Review each proposed change before confirming it.</p>
    <GeminiAssistant/>
  </>;
}
