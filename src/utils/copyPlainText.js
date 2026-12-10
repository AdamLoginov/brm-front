export async function copyPlainText(value) {
    if (window.isSecureContext && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
    } else {
        const previousFocus = document.activeElement;
        const field = document.createElement('textarea');
        field.value = value;
        field.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;';
        document.body.appendChild(field);
        try {
            field.focus(); field.select();
            if (!document.execCommand('copy')) throw new Error('Copy failed');
        } finally { field.remove(); previousFocus?.focus(); }
    }
}
