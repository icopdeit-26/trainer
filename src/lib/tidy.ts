/** Peramban mengirim akhir baris CRLF. Disamakan menjadi LF, dan karakter kendali dibuang, supaya sidik isi stabil dan PDF tidak mencetak simbol asing. */
export const tidy = (v: unknown) => String(v ?? "").replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim();
