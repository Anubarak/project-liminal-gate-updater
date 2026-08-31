import { initEditor } from './editor';

document.addEventListener('DOMContentLoaded', () => {
    initEditor();

    const statusContainer = document.getElementById('status-container');
    const resultContainer = document.getElementById('result-container');
    const executionStatus = document.getElementById('execution-status');
    const executionOutput = document.getElementById('execution-output');
    const csrfToken = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content');

    const updateStatusUI = (isRunning: boolean) => {
        if (!statusContainer) return;

        const badge = isRunning
            ? '<span class="status-badge online"><span class="dot online"></span> Running</span>'
            : '<span class="status-badge offline"><span class="dot offline"></span> Stopped</span>';

        statusContainer.innerHTML = `<h2 style="margin:0;">Project Liminal Gate</h2>${badge}`;
    };

    const handleAction = async (action: string) => {
        const url = action === 'get-server-status' ? '/get-status' : `/${action}`;
        const method = action === 'get-server-status' ? 'GET' : 'POST';

        const options: RequestInit = {
            method: method,
            headers: {
                'X-Requested-With': 'XMLHttpRequest',
                'Content-Type': 'application/json',
                'Accept': 'application/json',
            },
        };

        if (method === 'POST' && csrfToken) {
            options.headers = {
                ...options.headers,
                'X-CSRF-TOKEN': csrfToken
            };
        }

        try {
            if (executionOutput) executionOutput.textContent = 'Executing...';
            if (resultContainer) resultContainer.style.display = 'block';

            const response = await fetch(url, options);
            const data = await response.json();

            if (resultContainer && executionStatus && executionOutput) {
                executionStatus.className = data.returnVar === 0 ? 'badge-success' : 'badge-fail';
                executionStatus.textContent = data.returnVar === 0
                    ? 'Success (Exit Code 0)'
                    : `Failed (Exit Code ${data.returnVar})`;
                executionOutput.textContent = data.output;
            }

            updateStatusUI(data.isRunning);
        } catch (error) {
            console.error('Action failed:', error);
            if (executionOutput) {
                executionOutput.textContent = 'An error occurred during execution.';
            }
        }
    };

    document.querySelectorAll<HTMLButtonElement>('button[data-action]').forEach(button => {
        button.addEventListener('click', () => {
            const action = button.getAttribute('data-action');

            const confirm = button.dataset.confirm;

            if(typeof confirm !== 'undefined'){
                console.log(`Confirming action: ${action}`);
                if(!window.confirm('Are you sure you want to perform this action?')){
                    return;
                }
            }
            if (action) {
                handleAction(action);
            }
        });
    });
});
