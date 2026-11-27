// 출생지 경도표(진태양시 보정용). 시청·도청 소재지 기준 소수점 2자리 근사 — 시 단위 보정에는 충분하다(경도 0.01° ≈ 2.4초).
export interface City {
  id: string;
  name: string;
  lon: number;
  lat: number;
  timeZone: string;
}

export const CITIES: City[] = [
  { id: 'seoul', name: '서울', lon: 126.98, lat: 37.57, timeZone: 'Asia/Seoul' },
  { id: 'incheon', name: '인천', lon: 126.71, lat: 37.46, timeZone: 'Asia/Seoul' },
  { id: 'suwon', name: '수원', lon: 127.03, lat: 37.26, timeZone: 'Asia/Seoul' },
  { id: 'chuncheon', name: '춘천', lon: 127.73, lat: 37.88, timeZone: 'Asia/Seoul' },
  { id: 'gangneung', name: '강릉', lon: 128.88, lat: 37.75, timeZone: 'Asia/Seoul' },
  { id: 'cheongju', name: '청주', lon: 127.49, lat: 36.64, timeZone: 'Asia/Seoul' },
  { id: 'daejeon', name: '대전', lon: 127.38, lat: 36.35, timeZone: 'Asia/Seoul' },
  { id: 'sejong', name: '세종', lon: 127.29, lat: 36.48, timeZone: 'Asia/Seoul' },
  { id: 'jeonju', name: '전주', lon: 127.15, lat: 35.82, timeZone: 'Asia/Seoul' },
  { id: 'gwangju', name: '광주', lon: 126.85, lat: 35.16, timeZone: 'Asia/Seoul' },
  { id: 'mokpo', name: '목포', lon: 126.39, lat: 34.81, timeZone: 'Asia/Seoul' },
  { id: 'daegu', name: '대구', lon: 128.6, lat: 35.87, timeZone: 'Asia/Seoul' },
  { id: 'andong', name: '안동', lon: 128.73, lat: 36.57, timeZone: 'Asia/Seoul' },
  { id: 'pohang', name: '포항', lon: 129.34, lat: 36.02, timeZone: 'Asia/Seoul' },
  { id: 'ulsan', name: '울산', lon: 129.31, lat: 35.54, timeZone: 'Asia/Seoul' },
  { id: 'busan', name: '부산', lon: 129.08, lat: 35.18, timeZone: 'Asia/Seoul' },
  { id: 'changwon', name: '창원', lon: 128.68, lat: 35.23, timeZone: 'Asia/Seoul' },
  { id: 'jinju', name: '진주', lon: 128.11, lat: 35.18, timeZone: 'Asia/Seoul' },
  { id: 'jeju', name: '제주', lon: 126.53, lat: 33.5, timeZone: 'Asia/Seoul' },
  { id: 'pyongyang', name: '평양', lon: 125.75, lat: 39.03, timeZone: 'Asia/Pyongyang' },
  { id: 'tokyo', name: '도쿄', lon: 139.69, lat: 35.69, timeZone: 'Asia/Tokyo' },
  { id: 'beijing', name: '베이징', lon: 116.4, lat: 39.9, timeZone: 'Asia/Shanghai' },
  { id: 'newyork', name: '뉴욕', lon: -74.01, lat: 40.71, timeZone: 'America/New_York' },
  { id: 'la', name: '로스앤젤레스', lon: -118.24, lat: 34.05, timeZone: 'America/Los_Angeles' },
  { id: 'london', name: '런던', lon: -0.13, lat: 51.51, timeZone: 'Europe/London' },
  { id: 'sydney', name: '시드니', lon: 151.21, lat: -33.87, timeZone: 'Australia/Sydney' },
];

export const findCity = (id: string) => CITIES.find((c) => c.id === id || c.name === id);
