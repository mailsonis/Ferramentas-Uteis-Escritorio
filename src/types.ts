export type ActiveTab = 'home' | 'text-to-pdf' | 'images-to-pdf' | 'ocr-image' | 'pdf-to-jpg';

export interface ImageFileItem {
  id: string;
  file: File;
  dataUrl: string;
  name: string;
  size: number;
  width: number;
  height: number;
  rotation: number; // 0, 90, 180, 270
}

export type PageOrientation = 'portrait' | 'landscape';
export type PageSize = 'a4' | 'letter' | 'legal';
export type MarginType = 'none' | 'small' | 'large';
export type ImagesPerPage = 1 | 2 | 3 | 4;
export type ImageFitMode = 'contain' | 'cover';

export interface ImageToPdfConfig {
  orientation: PageOrientation;
  pageSize: PageSize;
  margin: MarginType;
  imagesPerPage: ImagesPerPage;
  fitMode: ImageFitMode;
  quality: number;
  filename: string;
}

export interface TextToPdfConfig {
  fontFamily: 'helvetica' | 'times' | 'courier';
  fontSize: number;
  lineHeight: number;
  orientation: PageOrientation;
  pageSize: PageSize;
  margin: MarginType;
  textAlign: 'left' | 'center' | 'right' | 'justify';
  textColor: string;
  headerText: string;
  footerText: string;
  includePageNumbers: boolean;
  filename: string;
}
