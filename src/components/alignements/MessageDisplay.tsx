const MessageDisplay = ({ submitMessage }) => {
  if (!submitMessage) return null;

  const isError = submitMessage.includes("Erreur") || submitMessage.includes("erreur");

  return (
    <div
      className={`mb-4 p-4 rounded-lg border flex items-start gap-3 ${
        isError
          ? "bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800 text-red-700 dark:text-red-300"
          : "bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800 text-green-700 dark:text-green-300"
      }`}
    >
      <span className="text-sm font-medium">{submitMessage}</span>
    </div>
  );
};

export default MessageDisplay;