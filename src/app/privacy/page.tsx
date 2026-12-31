import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Notice | HOPE Digital Growth",
  description: "How HOPE Digital Growth handles website enquiries, chatbot messages, and analytics."
};

export default function PrivacyNotice() {
  return <main className="container privacy-page">
    <a className="privacy-back" href="/">← Back to HOPE Digital Growth</a>
    <h1>Privacy notice</h1>
    <p>This notice explains what information this website processes when you contact HOPE Digital Growth or use the website chatbot.</p>

    <h2>Enquiries</h2>
    <p>If you submit the enquiry form, the information you provide — name, business, email, phone, selected service, and optional message — is stored in Supabase so the HOPE team can respond. Please do not include sensitive or confidential information.</p>

    <h2>Website chatbot</h2>
    <p>If the chatbot is configured and you use it, your messages are sent to OpenAI through its API to generate a response. The website does not save a chat transcript in its database. Avoid sharing personal, sensitive, or confidential information in chat.</p>

    <h2>Analytics</h2>
    <p>Vercel Analytics measures page views and website interactions. Custom events record action types and non-identifying details such as which portfolio category was selected or whether a request succeeded; form values and chat text are not included in those custom events.</p>

    <h2>Questions or requests</h2>
    <p>For questions about information submitted through this site, contact <a href="mailto:hopedigitalgrowth@gmail.com">hopedigitalgrowth@gmail.com</a>. A specific data-retention period is not published in this notice.</p>
  </main>;
}
