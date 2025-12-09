import { jsPDF } from 'jspdf';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { Client, Payment } from '../types';
import { format } from 'date-fns';
import { getSettings } from './storageService';

export const generateReceipt = async (payment: Payment, client: Client) => {
    const doc = new jsPDF();
    const currency = getSettings().currencySymbol;

    // --- Header ---
    doc.setFontSize(22);
    doc.setTextColor(26, 115, 232); // Blue
    doc.text("Money Collector", 105, 20, { align: "center" });

    doc.setFontSize(12);
    doc.setTextColor(100);
    doc.text("Payment Receipt", 105, 28, { align: "center" });

    // --- Line ---
    doc.setDrawColor(200);
    doc.line(20, 35, 190, 35);

    // --- Details ---
    doc.setFontSize(10);
    doc.setTextColor(0);

    let y = 50;
    const lineHeight = 8;

    // Receipt Info
    doc.text(`Receipt #: ${payment.id.slice(-6).toUpperCase()}`, 20, y);
    doc.text(`Date: ${format(new Date(payment.date), 'MMMM d, yyyy')}`, 140, y);
    y += lineHeight * 2;

    // Client Info
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text("Bill To:", 20, y);
    y += lineHeight;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.text(client.name, 20, y);
    y += lineHeight;
    doc.text(client.phone, 20, y);
    if (client.address) {
        y += lineHeight;
        doc.text(client.address, 20, y);
    }
    y += lineHeight * 2;

    // Payment Info
    doc.setFillColor(245, 247, 250);
    doc.rect(20, y - 5, 170, 25, 'F'); // Background box

    doc.setFont("helvetica", "bold");
    doc.text("Payment Details", 25, y);
    y += lineHeight;

    doc.setFont("helvetica", "normal");
    doc.text(`Month: ${payment.monthStr}`, 25, y);
    doc.text(`Method: ${payment.method}`, 100, y);
    y += lineHeight;

    // Amount
    y += lineHeight;
    doc.setFontSize(16);
    doc.setTextColor(26, 115, 232);
    doc.text(`Total Paid: ${currency} ${payment.amount}`, 185, y - 10, { align: "right" });

    // --- Footer ---
    doc.setFontSize(10);
    doc.setTextColor(150);
    doc.text("Thank you for your business!", 105, 280, { align: "center" });

    // --- Save Logic ---
    const pdfBase64 = doc.output('datauristring').split(',')[1];
    const fileName = `Receipt_${client.name.replace(/[^a-z0-9]/gi, '_')}_${payment.monthStr}.pdf`;

    try {
        // 1. Try Downloads
        await Filesystem.writeFile({
            path: `Download/${fileName}`,
            data: pdfBase64,
            directory: Directory.ExternalStorage,
            recursive: true
        });
        alert(`Receipt saved to Downloads: ${fileName}`);
    } catch (e) {
        console.error("Save to Downloads failed, trying Share:", e);
        try {
            // 2. Fallback to Cache & Share
            const fileResult = await Filesystem.writeFile({
                path: fileName,
                data: pdfBase64,
                directory: Directory.Cache
            });

            await Share.share({
                title: 'Payment Receipt',
                url: fileResult.uri,
                dialogTitle: 'Share Receipt'
            });
        } catch (innerE) {
            console.error("Share failed:", innerE);
            alert("Could not save receipt.");
        }
    }
};
