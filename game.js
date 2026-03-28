const pulseButton = document.getElementById("pulse-button");
const log = document.getElementById("log");

let actionCount = 0;

function appendLogLine(message) {
    const entry = document.createElement("p");
    entry.textContent = message;
    log.append(entry);
}

pulseButton.addEventListener("click", () => {
    actionCount += 1;
    appendLogLine(`Placeholder action ${actionCount} executed. No gameplay attached yet.`);
});
