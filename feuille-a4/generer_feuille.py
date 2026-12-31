#!/usr/bin/env python3
"""Génère la feuille A4 imprimable (PDF noir et blanc) du Cul de chouette.

Usage : python3 generer_feuille.py
Sortie : cul-de-chouette-A4.pdf (et qr-code.png) dans ce dossier.
"""
import os

import qrcode
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.pdfgen import canvas
from reportlab.lib.utils import ImageReader

PAGE_W, PAGE_H = A4  # 595.27 x 841.89 pt
URL = "https://niamor-dev91.github.io/Cul-de-chouette-/"
OUT_DIR = os.path.dirname(os.path.abspath(__file__))
PDF_PATH = os.path.join(OUT_DIR, "cul-de-chouette-A4.pdf")
QR_PATH = os.path.join(OUT_DIR, "qr-code.png")

BLACK = (0, 0, 0)
WHITE = (1, 1, 1)
GRAY = (0.35, 0.35, 0.35)
LIGHT = (0.92, 0.92, 0.92)

PIP_LAYOUTS = {
    1: [(0.5, 0.5)],
    2: [(0.25, 0.25), (0.75, 0.75)],
    3: [(0.25, 0.25), (0.5, 0.5), (0.75, 0.75)],
    4: [(0.25, 0.25), (0.75, 0.25), (0.25, 0.75), (0.75, 0.75)],
    5: [(0.25, 0.25), (0.75, 0.25), (0.5, 0.5), (0.25, 0.75), (0.75, 0.75)],
    6: [(0.25, 0.2), (0.75, 0.2), (0.25, 0.5), (0.75, 0.5), (0.25, 0.8), (0.75, 0.8)],
}


def draw_die(c, x, y, size, value):
    c.setFillColor(WHITE)
    c.setStrokeColor(BLACK)
    c.setLineWidth(1.6)
    c.roundRect(x, y, size, size, size * 0.18, stroke=1, fill=1)
    c.setFillColor(BLACK)
    for px, py in PIP_LAYOUTS[value]:
        c.circle(x + px * size, y + py * size, size * 0.055, stroke=0, fill=1)


def make_qr():
    qr = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_M, border=2)
    qr.add_data(URL)
    qr.make(fit=True)
    img = qr.make_image(fill_color="black", back_color="white")
    img.save(QR_PATH)


def frame(c):
    m = 12 * mm
    c.setStrokeColor(BLACK)
    c.setLineWidth(2.2)
    c.rect(m, m, PAGE_W - 2 * m, PAGE_H - 2 * m)
    c.setLineWidth(0.8)
    c.rect(m + 4, m + 4, PAGE_W - 2 * m - 8, PAGE_H - 2 * m - 8)


def header(c):
    top = PAGE_H - 30 * mm
    c.setFillColor(BLACK)
    c.setFont("Times-Bold", 34)
    c.drawCentredString(PAGE_W / 2, top, "LE CUL DE CHOUETTE")
    c.setFont("Times-Italic", 13)
    c.drawCentredString(PAGE_W / 2, top - 8 * mm, "« Grelotte, ça picote ! » — le jeu de dés de Kaamelott")
    c.setLineWidth(1.2)
    c.line(40 * mm, top - 12 * mm, PAGE_W - 40 * mm, top - 12 * mm)
    # trois dés décoratifs
    size = 13 * mm
    y = top - 12 * mm - size - 5 * mm
    x0 = PAGE_W / 2 - (3 * size + 2 * 4 * mm) / 2
    for i, v in enumerate((4, 2, 1)):
        draw_die(c, x0 + i * (size + 4 * mm), y, size, v)


def section_title(c, y, text):
    c.setFont("Times-Bold", 15)
    c.setFillColor(BLACK)
    c.drawString(22 * mm, y, text)
    c.setLineWidth(0.8)
    c.line(22 * mm, y - 3, PAGE_W - 22 * mm, y - 3)
    return y - 7 * mm


def body(c, x, y, text, font="Times-Roman", size=10.5, leading=13.5, width=None):
    from reportlab.pdfbase.pdfmetrics import stringWidth

    c.setFont(font, size)
    c.setFillColor(BLACK)
    words = text.split()
    max_w = (width or (PAGE_W - 2 * x))
    line = ""
    for w in words:
        trial = (line + " " + w).strip()
        if stringWidth(trial, font, size) <= max_w:
            line = trial
        else:
            c.drawString(x, y, line)
            y -= leading
            line = w
    if line:
        c.drawString(x, y, line)
        y -= leading
    return y


def wrap(text, font, size, width):
    from reportlab.pdfbase.pdfmetrics import stringWidth

    words = text.split()
    lines, line = [], ""
    for w in words:
        trial = (line + " " + w).strip()
        if stringWidth(trial, font, size) <= width:
            line = trial
        else:
            if line:
                lines.append(line)
            line = w
    if line:
        lines.append(line)
    return lines or [""]


def combo_table(c, y):
    x0 = 22 * mm
    x1 = PAGE_W - 22 * mm
    col1 = x0 + 56 * mm
    col2 = col1 + 24 * mm
    col3 = x1
    rows = [
        ("Combinaison", "Exemple", "Points"),
        ("Cul de chouette (3 dés identiques)", "6-6-6", "40 + 10 × valeur : 1→50, 2→60, 3→70, 4→80, 5→90, 6→100"),
        ("Chouette velue (chouette + velute)", "3-3-6", "vaut la Velute (72 ici). 1er à crier « Pas mou, le caillou ! »"),
        ("Chouette (2 dés identiques)", "5-5-2", "le carré : 1→1, 2→4, 3→9, 4→16, 5→25, 6→36"),
        ("Velute (a + b = c, le cul est le plus élevé)", "2-3-5", "double du carré du cul : 3→18, 4→32, 5→50, 6→72"),
        ("Suite (3 dés qui se suivent)", "2-3-4", "tous crient « Grelotte ça picote ! » : le dernier perd 10 pts"),
        ("Néant (aucune combinaison)", "3-4-6", "0 pt, mais le lanceur gagne une Grelottine"),
    ]
    f_size = 9.6
    leading = 3.9 * mm
    pad = 3.4 * mm
    c.setLineWidth(1)
    top = y + 2.5 * mm
    ry = y
    for i, (a, b, d) in enumerate(rows):
        is_head = i == 0
        font_a = "Times-Bold" if is_head else "Times-Roman"
        font_d = "Times-Bold" if is_head else "Times-Roman"
        lines_a = wrap(a, font_a, 10.5 if is_head else f_size, col1 - x0 - 4 * mm)
        lines_b = wrap(b, font_a, 10.5 if is_head else f_size, col2 - col1 - 4 * mm)
        lines_d = wrap(d, font_d, 10.5 if is_head else f_size, col3 - col2 - 4 * mm)
        n = max(len(lines_a), len(lines_b), len(lines_d))
        row_h = n * leading + pad
        if is_head:
            c.setFillColor(LIGHT)
            c.rect(x0, ry - row_h + pad / 2, x1 - x0, row_h, stroke=0, fill=1)
        c.setFillColor(BLACK)
        ty = ry - pad / 2 - 3.2 * mm
        c.setFont(font_a, 10.5 if is_head else f_size)
        for ln in lines_a:
            c.drawString(x0 + 2 * mm, ty, ln)
            ty -= leading
        ty = ry - pad / 2 - 3.2 * mm
        c.setFont(font_a, 10.5 if is_head else f_size)
        for ln in lines_b:
            c.drawString(col1 + 2 * mm, ty, ln)
            ty -= leading
        ty = ry - pad / 2 - 3.2 * mm
        c.setFont(font_d, 10.5 if is_head else f_size)
        for ln in lines_d:
            c.drawString(col2 + 2 * mm, ty, ln)
            ty -= leading
        ry -= row_h
    bottom = ry + pad / 2
    c.rect(x0, bottom, x1 - x0, top - bottom, stroke=1, fill=0)
    c.line(col1, bottom, col1, top)
    c.line(col2, bottom, col2, top)
    return bottom - 6 * mm


def footer(c):
    # QR code + lien
    qr_size = 30 * mm
    qx = 22 * mm
    qy = 20 * mm
    c.setFillColor(WHITE)
    c.setStrokeColor(BLACK)
    c.setLineWidth(1.2)
    c.rect(qx - 2 * mm, qy - 2 * mm, qr_size + 4 * mm, qr_size + 4 * mm, stroke=1, fill=1)
    c.drawImage(ImageReader(QR_PATH), qx, qy, qr_size, qr_size)
    c.setFillColor(BLACK)
    c.setFont("Times-Bold", 11)
    c.drawString(qx + qr_size + 8 * mm, qy + qr_size - 4 * mm, "Feuille de scores en ligne :")
    c.setFont("Times-Roman", 10.5)
    c.drawString(qx + qr_size + 8 * mm, qy + qr_size - 10 * mm, URL)
    c.setFont("Times-Italic", 9)
    c.drawString(qx + qr_size + 8 * mm, qy + 6 * mm,
                 "Feuille inspirée de Kaamelott — scannez le QR code pour saisir les scores.")


def main():
    make_qr()
    c = canvas.Canvas(PDF_PATH, pagesize=A4)
    c.setTitle("Le Cul de Chouette — feuille A4 (règles + QR code)")
    c.setAuthor("Niamor-dev91")
    frame(c)
    header(c)

    y = PAGE_H - 30 * mm - 12 * mm - 13 * mm - 5 * mm - 8 * mm
    y = section_title(c, y, "Le jeu en bref")
    y = body(c, 22 * mm, y,
             "3 dés, de 2 à 16 joueurs. Objectif : atteindre ou dépasser 343 points "
             "(C-D-C = 3e, 4e et 3e lettres de l'alphabet). À son tour, chaque joueur lance "
             "deux dés (les chouettes), puis le troisième (le cul), et marque les points de la combinaison.")
    y -= 3 * mm

    y = section_title(c, y, "Les combinaisons")
    y = combo_table(c, y)

    y = section_title(c, y, "Actions & défis")
    y = body(c, 22 * mm, y,
             "• Sirotage : après une Chouette, relancer un dé pour tenter un Cul de chouette. "
             "Les autres parient sur la valeur du dé en criant un nom d'oiseau "
             "(Linotte 1, Alouette 2, Fauvette 3, Mouette 4, Bergeronnette 5, Chouette 6) : "
             "pari gagnant = 25 pts. Sirotage raté : la Chouette est retirée du score.",
             size=10, leading=12.5)
    y = body(c, 22 * mm, y,
             "• Civet : miser jusqu'à 102 points sur sa prochaine combinaison "
             "(obtenu en ratant un sirotage sur une Chouette de 6).",
             size=10, leading=12.5)
    y = body(c, 22 * mm, y,
             "• Grelottine : après un Néant, défier un joueur (« Grelottine ! ») de réaliser "
             "une combinaison contre une mise (max 30 % du plus petit des deux scores).",
             size=10, leading=12.5)
    y = body(c, 22 * mm, y,
             "On convient en début de partie si les scores négatifs sont autorisés "
             "(à −343 points, le joueur est éliminé).",
             size=10, leading=12.5)
    y -= 2 * mm

    y = section_title(c, y, "Citations de la table")
    y = body(c, 22 * mm, y, "« Le gras, c'est la vie. » — Caradoc", size=10, leading=12)
    y = body(c, 22 * mm, y, "« C'est pas faux. » — Perceval", size=10, leading=12)
    y = body(c, 22 * mm, y,
             "« Grelotte, ça picote ! » — tout le monde, sur une Suite. "
             "« Pas mou, le caillou ! » — le plus rapide, sur une Chouette velue.",
             size=10, leading=12)
    y = body(c, 22 * mm, y, "Petit dialogue autour de la table (pastiche) :",
             font="Times-Bold", size=10, leading=12)
    y = body(c, 26 * mm, y, "Caradoc : « Chouette de 5, 25 points ! »  Perceval : « C'est pas faux. »",
             font="Times-Italic", size=10, leading=12)
    y = body(c, 26 * mm, y, "Caradoc : « Allez, je sirote ! »  Perceval : « Sirote quoi ? »",
             font="Times-Italic", size=10, leading=12)
    y = body(c, 26 * mm, y, "Caradoc : « Le dé, Perceval. Le dé. »  … sirotage raté !",
             font="Times-Italic", size=10, leading=12)
    y = body(c, 26 * mm, y, "Caradoc : « T'inquiète pas. Le gras, c'est la vie. »",
             font="Times-Italic", size=10, leading=12)

    footer(c)
    c.showPage()
    c.save()
    print("PDF généré :", PDF_PATH)


if __name__ == "__main__":
    main()
