// Campus 42 Luanda na Intra. Usado no conteúdo do QR Code do estudante.
export const STUDENT_QR_CAMPUS_ID = 68;

// Opções de renderização partilhadas pelos QR Codes de estudante (PDF e imagem individual)
export const STUDENT_QR_OPTIONS = {
    errorCorrectionLevel: 'M',
    margin: 1,
} as const;

/*
 * Conteúdo (ainda por criptografar) do QR Code do estudante:
 * cc42user<intraId>#<login>#<displayName>#<cursusId>#<campusId>#
 * Tem de ser igual em todos os sítios onde o QR é gerado, porque o leitor depende deste formato.
 */
export function buildStudentQrData(student: {
    intraId: number | undefined;
    login: string | undefined;
    displayName: string | undefined;
    cursusId: number | undefined;
}): string {
    return (
        'cc42user' +
        student.intraId + '#' +
        student.login + '#' +
        student.displayName + '#' +
        student.cursusId + '#' +
        STUDENT_QR_CAMPUS_ID + '#'
    );
}
