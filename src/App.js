// App.js
// 業務日報アプリのメインコンポーネント

import React, { useState, useEffect } from 'react';
import html2pdf from 'html2pdf.js';
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, doc, setDoc, onSnapshot, collection, query, where, getDocs, updateDoc, deleteDoc } from 'firebase/firestore';

// グローバル変数からFirebase設定と認証トークンを取得
// 環境によっては定義されていない場合があるため、デフォルト値を使用
const firebaseConfig = {
  apiKey: "AIzaSyBydZtDp2eNkVpyT5Q5IqemoScvv9Z-Ia8",
  authDomain: "daily-report-app-for-kurosawa.firebaseapp.com",
  projectId: "daily-report-app-for-kurosawa",
  storageBucket: "daily-report-app-for-kurosawa.firebasestorage.app",
  messagingSenderId: "374784571678",
  appId: "1:374784571678:web:f45f1225bccd2f3a03710f",
  measurementId: "G-JWWCC8H1S1"
};

const initialAuthToken = typeof __initial_auth_token !== 'undefined' ? __initial_auth_token : null;
const appId = typeof __app_id !== 'undefined' ? __app_id : 'default-app-id';

// Firebaseサービスの初期化
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

// データを保存するFirestoreコレクションのパスを定義
const reportsCollectionPath = `/artifacts/${appId}/users/`;

function App() {
  // コンポーネントの状態管理
  const [reportText, setReportText] = useState(''); // 日報のテキスト
  const [reports, setReports] = useState([]); // 取得した日報のリスト
  const [selectedDate, setSelectedDate] = useState(''); // 選択された日付
  const [currentUserId, setCurrentUserId] = useState(null); // 現在のユーザーID
  const [isAuthReady, setIsAuthReady] = useState(false); // 認証準備完了フラグ
  const [error, setError] = useState(null); // エラーメッセージ
  const [isEditMode, setIsEditMode] = useState(false); // 編集モード
  const [editId, setEditId] = useState(null); // 編集中の日報ID
  const [isSaving, setIsSaving] = useState(false); // 保存中フラグ
  const [message, setMessage] = useState(''); // ユーザーへのメッセージ

  // コンポーネントの初期化と認証処理
  useEffect(() => {
    const handleAuth = async () => {
      try {
        if (initialAuthToken) {
          await signInAnonymously(auth);
        } else {
          await signInAnonymously(auth);
        }
      } catch (e) {
        console.error("Firebase Auth Error:", e);
        setError("認証に失敗しました。");
      }
    };

    handleAuth();

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        setCurrentUserId(user.uid);
      } else {
        console.log("No user is signed in.");
      }
      setIsAuthReady(true);
    });

    return () => unsubscribe();
  }, []);

  // 認証完了後にFirestoreからデータを取得
  useEffect(() => {
    if (!isAuthReady || !currentUserId) return;

    try {
      const userReportsCollectionPath = `${reportsCollectionPath}${currentUserId}/dailyReports`;
      const q = query(collection(db, userReportsCollectionPath));
      
      const unsubscribe = onSnapshot(q, (querySnapshot) => {
        const fetchedReports = [];
        querySnapshot.forEach((doc) => {
          fetchedReports.push({ id: doc.id, ...doc.data() });
        });
        // 日付でソート
        fetchedReports.sort((a, b) => new Date(b.date) - new Date(a.date));
        setReports(fetchedReports);
      });

      return () => unsubscribe();
    } catch (e) {
      console.error("Firestore data fetch error:", e);
      setError("日報の取得に失敗しました。");
    }
  }, [isAuthReady, currentUserId]);

  // 日付の変更を処理
  const handleDateChange = (e) => {
    setSelectedDate(e.target.value);
  };

  // 日報テキストの変更を処理
  const handleReportChange = (e) => {
    setReportText(e.target.value);
  };

  // フォームの送信を処理
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!reportText.trim() || !selectedDate) {
      setMessage('日付と日報の両方を入力してください。');
      return;
    }

    setIsSaving(true);
    setMessage('');
    
    try {
      if (!currentUserId) {
        setError("ユーザーIDが取得できませんでした。再読み込みしてください。");
        setIsSaving(false);
        return;
      }

      const userReportsCollectionPath = `${reportsCollectionPath}${currentUserId}/dailyReports`;
      const reportsQuery = query(collection(db, userReportsCollectionPath), where("date", "==", selectedDate));
      const querySnapshot = await getDocs(reportsQuery);

      if (querySnapshot.size > 0 && !isEditMode) {
        setMessage('この日付の日報はすでに存在します。編集するか、別の日付を選択してください。');
        setIsSaving(false);
        return;
      }

      if (isEditMode) {
        const docRef = doc(db, userReportsCollectionPath, editId);
        await updateDoc(docRef, {
          report: reportText,
          timestamp: new Date().toISOString(),
        });
        setMessage('日報が更新されました。');
      } else {
        await setDoc(doc(db, userReportsCollectionPath, selectedDate), {
          date: selectedDate,
          report: reportText,
          timestamp: new Date().toISOString(),
        });
        setMessage('日報が保存されました。');
      }
      
      setReportText('');
      setSelectedDate('');
      setIsEditMode(false);
      setEditId(null);
    } catch (e) {
      console.error("Error writing document: ", e);
      setError("日報の保存中にエラーが発生しました。");
    } finally {
      setIsSaving(false);
    }
  };

  // 日報の編集を処理
  const handleEdit = (report) => {
    setIsEditMode(true);
    setEditId(report.id);
    setSelectedDate(report.date);
    setReportText(report.report);
    setMessage(`「${report.date}」の日報を編集しています。`);
  };

  // 日報の削除を処理
  const handleDelete = async (id) => {
    if (window.confirm('この日報を削除してもよろしいですか？')) {
      try {
        const docRef = doc(db, `${reportsCollectionPath}${currentUserId}/dailyReports`, id);
        await deleteDoc(docRef);
        setMessage('日報が削除されました。');
      } catch (e) {
        console.error("Error deleting document: ", e);
        setError("日報の削除中にエラーが発生しました。");
      }
    }
  };

  // 日報をPDFとしてダウンロード
  const downloadReport = (report) => {
    const element = document.createElement('div');
    element.innerHTML = `
      <h1 style="font-size: 24px; font-weight: bold; margin-bottom: 20px;">業務日報</h1>
      <p style="margin-bottom: 10px;"><strong>日付:</strong> ${report.date}</p>
      <div style="white-space: pre-wrap; line-height: 1.5;">${report.report}</div>
    `;
    
    const opt = {
      margin:       1,
      filename:     `業務日報_${report.date}.pdf`,
      image:        { type: 'jpeg', quality: 0.98 },
      html2canvas:  { scale: 2 },
      jsPDF:        { unit: 'in', format: 'letter', orientation: 'portrait' }
    };

    html2pdf().from(element).set(opt).save();
    setMessage(`「${report.date}」の日報をダウンロードしました。`);
  };

  return (
    <div className="min-h-screen bg-gray-100 p-8 font-sans antialiased">
      <div className="max-w-4xl mx-auto bg-white rounded-xl shadow-lg p-8">
        <h1 className="text-4xl font-extrabold text-gray-900 mb-6 text-center">
          業務日報アプリ
        </h1>
        {currentUserId && (
          <div className="bg-gray-100 p-4 rounded-lg mb-4 text-sm text-gray-600">
            <strong>ユーザーID:</strong> {currentUserId}
          </div>
        )}
        <div className="mb-6 text-center">
          {message && <div className="p-3 mb-4 text-green-700 bg-green-100 rounded-lg">{message}</div>}
          {error && <div className="p-3 mb-4 text-red-700 bg-red-100 rounded-lg">{error}</div>}
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="flex flex-col">
            <label htmlFor="date" className="text-gray-700 font-bold mb-2">日付</label>
            <input
              type="date"
              id="date"
              value={selectedDate}
              onChange={handleDateChange}
              className="p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              required
            />
          </div>
          <div className="flex flex-col">
            <label htmlFor="reportText" className="text-gray-700 font-bold mb-2">日報</label>
            <textarea
              id="reportText"
              value={reportText}
              onChange={handleReportChange}
              rows="10"
              className="p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="今日の業務内容、進捗、課題などを入力してください..."
              required
            ></textarea>
          </div>
          <div className="flex space-x-4">
            <button
              type="submit"
              className={`flex-1 py-3 rounded-lg text-white font-semibold transition-all duration-300 ${
                isSaving ? 'bg-gray-400 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700 active:bg-blue-800'
              }`}
              disabled={isSaving}
            >
              {isSaving ? '保存中...' : (isEditMode ? '日報を更新' : '日報を保存')}
            </button>
            {isEditMode && (
              <button
                type="button"
                onClick={() => {
                  setIsEditMode(false);
                  setEditId(null);
                  setReportText('');
                  setSelectedDate('');
                  setMessage('');
                }}
                className="flex-1 py-3 rounded-lg text-white font-semibold transition-all duration-300 bg-gray-500 hover:bg-gray-600 active:bg-gray-700"
              >
                キャンセル
              </button>
            )}
          </div>
        </form>

        <div className="mt-8">
          <h2 className="text-2xl font-bold text-gray-800 mb-4 border-b pb-2">過去の日報</h2>
          {reports.length === 0 ? (
            <p className="text-gray-500">日報はまだありません。</p>
          ) : (
            <ul className="space-y-4">
              {reports.map((report) => (
                <li key={report.id} className="bg-gray-50 p-4 rounded-lg shadow-sm border border-gray-200">
                  <div className="flex justify-between items-center mb-2">
                    <h3 className="text-xl font-semibold text-gray-900">日付: {report.date}</h3>
                    <div className="flex space-x-2">
                      <button
                        onClick={() => handleEdit(report)}
                        className="p-2 bg-yellow-500 text-white rounded-full hover:bg-yellow-600 transition-colors"
                        aria-label="編集"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                          <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zm-5.746 3.032l-.248-.063c-.454-.114-.645-.59-.531-1.044l1.246-4.985a1 1 0 011.044-.531l4.985 1.246c.454.114.645.59.531 1.044l-1.246 4.985c-.114.454-.59.645-1.044.531l-4.985-1.246z" />
                        </svg>
                      </button>
                      <button
                        onClick={() => handleDelete(report.id)}
                        className="p-2 bg-red-500 text-white rounded-full hover:bg-red-600 transition-colors"
                        aria-label="削除"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                          <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                        </svg>
                      </button>
                      <button
                        onClick={() => downloadReport(report)}
                        className="p-2 bg-green-500 text-white rounded-full hover:bg-green-600 transition-colors"
                        aria-label="PDFダウンロード"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                          <path fillRule="evenodd" d="M12 2a2 2 0 012 2v12a2 2 0 01-2 2H8a2 2 0 01-2-2V4a2 2 0 012-2h4zm-1 8a1 1 0 00-1-1h-2a1 1 0 100 2h2a1 1 0 001-1zm-1-3a1 1 0 00-1-1h-2a1 1 0 100 2h2a1 1 0 001-1zm-1 6a1 1 0 00-1-1h-2a1 1 0 100 2h2a1 1 0 001-1z" clipRule="evenodd" />
                        </svg>
                      </button>
                    </div>
                  </div>
                  <div className="text-gray-800 whitespace-pre-wrap">{report.report}</div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

export default App;
