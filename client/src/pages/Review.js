import React, { useEffect, useState, useRef } from 'react';
import {
  Container,
  Row,
  Col,
  Card,
  Button,
  Badge,
  Table,
  Form,
  Modal,
  Spinner
} from 'react-bootstrap';
import { useNavigate } from 'react-router-dom';
import html2pdf from 'html2pdf.js';
import axios from 'axios';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import './Review.css';

function Review() {
  const [trackData, setTrackData] = useState([]);
  const [selectedTopic, setSelectedTopic] = useState('All');
  const [selectedDifficulty, setSelectedDifficulty] = useState('All');
  const [selectedDate, setSelectedDate] = useState('All');
  const [filteredData, setFilteredData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const pdfRef = useRef();

  // AI states
  const [showModal, setShowModal] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiExplanation, setAiExplanation] = useState('');

  useEffect(() => {
    const fetchTrackData = async () => {
      const token = localStorage.getItem('token');
      if (!token) {
        navigate('/login');
        return;
      }

      try {
        const res = await axios.get('http://localhost:5000/api/tracking', {
          headers: { Authorization: `Bearer ${token}` }
        });
        setTrackData(res.data);
      } catch (err) {
        console.error('Failed to fetch tracking data:', err);
        if (err.response?.status === 401) {
          setError('Session expired. Please log in again.');
          localStorage.removeItem('token');
          setTimeout(() => navigate('/login'), 1500);
        } else {
          setError('Something went wrong while fetching data.');
        }
      } finally {
        setLoading(false);
      }
    };

    fetchTrackData();
  }, [navigate]);

  useEffect(() => {
    let filtered = [...trackData];

    if (selectedTopic !== 'All') {
      filtered = filtered.filter((item) => item.topic === selectedTopic);
    }

    if (selectedDifficulty !== 'All') {
      filtered = filtered.filter((item) => {
        const itemDifficulty = item.difficulty || 'medium';
        return itemDifficulty === selectedDifficulty;
      });
    }

    if (selectedDate !== 'All') {
      filtered = filtered.filter((item) => {
        const localDate = new Date(item.date).toLocaleDateString('en-IN', {
          timeZone: 'Asia/Kolkata'
        });
        return localDate === selectedDate;
      });
    }

    setFilteredData(filtered);
  }, [trackData, selectedTopic, selectedDifficulty, selectedDate]);

  const formatIST = (dateStr) => {
    const date = new Date(dateStr);
    return date.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
  };

  const downloadReviewPDF = () => {
    const opt = {
      margin: 0.5,
      filename: `review-report.pdf`,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 3, backgroundColor: '#fff' },
      jsPDF: { unit: 'in', format: 'letter', orientation: 'portrait' }
    };
    html2pdf().set(opt).from(pdfRef.current).save();
  };

  const buildLocalFallback = (res) => {
    const userAnswer = res?.selectedOption ?? 'N/A';
    const correctAnswer = res?.correctAnswer ?? 'N/A';
    const explanation = res?.explanation && res.explanation !== 'N/A' ? res.explanation : '';
    return `❌ Incorrect Answer Analysis\n\nYour Answer: ${userAnswer}\nCorrect Answer: ${correctAnswer}\n\nWhy it's wrong: Your answer doesn't match the correct solution for this problem.\n\nCorrect Approach: ${explanation || 'Review the core concept for this question and try a similar example.'}\n\nLearning Tip: Revisit the topic and practice a few similar problems.`;
  };

  const getAIExplanation = async (res) => {
    setShowModal(true);
    setAiLoading(true);
    setAiExplanation('');

    try {
      const response = await axios.post(
        'http://localhost:5000/api/ai/review',
        {
          question: res.question,
          options: res.options || [],
          correctAnswer: res.correctAnswer,
          userAnswer: res.selectedOption,
          explanation: res.explanation || ''
        },
        { timeout: 12000 }
      );

      const text = (response?.data?.review ?? '').toString();
      if (!text.trim() || text.trim().length < 10) {
        const fallback = buildLocalFallback(res);
        setAiExplanation(fallback);
      } else {
        setAiExplanation(text);
      }
    } catch (error) {
      console.error('AI Review fetch failed:', error?.message || error);
      setAiExplanation(buildLocalFallback(res));
    }

    setAiLoading(false);
  };

  const getBatchAIExplanations = async (attempt) => {
    const wrong = (attempt?.responses || []).filter((r) => !r.isCorrect);
    if (wrong.length === 0) {
      toast.info('No wrong answers in this attempt.');
      return;
    }

    setShowModal(true);
    setAiLoading(true);
    setAiExplanation('');

    const items = wrong.map((r) => ({
      question: r.question,
      options: r.options || [],
      userAnswer: r.selectedOption,
      correctAnswer: r.correctAnswer,
      explanation: r.explanation || ''
    }));

    try {
      const response = await axios.post(
        'http://localhost:5000/api/ai/reviews/batch',
        { items },
        { timeout: Math.max(20000, wrong.length * 12000) }
      );
      const reviews = Array.isArray(response?.data?.reviews) ? response.data.reviews : [];

      if (!reviews.length) {
        // Local combined fallback
        const combined = wrong
          .map((r, i) => `Q${i + 1}. ${r.question}\n\n${buildLocalFallback(r)}`)
          .join('\n\n-----------------------------\n\n');
        setAiExplanation(combined);
      } else {
        // Combine with headers for readability
        const combined = reviews
          .map((txt, i) => {
            const header = `Q${i + 1}. ${wrong[i]?.question || ''}`;
            const body = (txt || '').toString().trim();
            return `${header}\n\n${body || buildLocalFallback(wrong[i])}`;
          })
          .join('\n\n-----------------------------\n\n');
        setAiExplanation(combined);
      }
    } catch (error) {
      console.error('Batch AI Review fetch failed:', error?.message || error);
      const combined = wrong
        .map((r, i) => `Q${i + 1}. ${r.question}\n\n${buildLocalFallback(r)}`)
        .join('\n\n-----------------------------\n\n');
      setAiExplanation(combined);
    }

    setAiLoading(false);
  };

  const allTopics = trackData.length > 0 ? ['All', ...new Set(trackData.map((item) => item.topic))] : ['All'];
  const allDates = trackData.length > 0 ? ['All', ...new Set(
    trackData.map((item) =>
      new Date(item.date).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })
    )
  )] : ['All'];

  return (
    <div className="review-bg py-5">
      <ToastContainer
        position="top-right"
        autoClose={3000}
        hideProgressBar={false}
        newestOnTop={false}
        closeOnClick
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
        theme="light"
      />
      <Container>
        <Card className="review-card">
          <div className="review-header">
            <h3 className="fw-bold">📝 Review Questions</h3>
            <Button variant="dark" onClick={() => navigate('/dashboard')}>
              Back to Dashboard
            </Button>
          </div>

          <Row className="review-filters mb-4">
            <Col md={4} className="mb-2">
              <label htmlFor="topicSelect" className="form-label fw-semibold">📚 Filter by Topic</label>
              <Form.Select
                id="topicSelect"
                value={selectedTopic}
                onChange={(e) => setSelectedTopic(e.target.value)}
              >
                {allTopics.map((topic, idx) => (
                  <option key={idx} value={topic}>{topic}</option>
                ))}
              </Form.Select>
            </Col>
            <Col md={4} className="mb-2">
              <label htmlFor="difficultySelect" className="form-label fw-semibold">🎯 Filter by Difficulty</label>
              <Form.Select
                id="difficultySelect"
                value={selectedDifficulty}
                onChange={(e) => setSelectedDifficulty(e.target.value)}
              >
                <option value="All">All Difficulties</option>
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </Form.Select>
            </Col>
            <Col md={4} className="mb-2">
              <label htmlFor="dateSelect" className="form-label fw-semibold">📅 Filter by Date</label>
              <Form.Select
                id="dateSelect"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
              >
                {allDates.map((date, idx) => (
                  <option key={idx} value={date}>{date}</option>
                ))}
              </Form.Select>
            </Col>
          </Row>

          <div className="d-grid mb-4">
            <Button className="review-export-btn" onClick={downloadReviewPDF}>
              📥 Export to PDF
            </Button>
          </div>

          <div ref={pdfRef} className="pdf-wrapper">
            {loading ? (
              <div className="text-center py-5">
                <div className="spinner-border text-primary" role="status">
                  <span className="visually-hidden">Loading...</span>
                </div>
                <p className="mt-3">Loading tracking data...</p>
              </div>
            ) : error ? (
              <div className="alert alert-danger text-center">{error}</div>
            ) : filteredData.length === 0 ? (
              <h6 className="review-no-data">No matching records found.</h6>
            ) : (
              filteredData.map((attempt, index) => (
                <Card className="mb-5 p-4 border-0 shadow-sm" key={index}>
                  <div className="d-flex justify-content-between align-items-center mb-3">
                    <div>
                      <div className="review-date-time">
                        <span className="icon">📅</span> {formatIST(attempt.date)}
                      </div>
                      <h6>
                        <Badge bg="info" className="review-badge">{attempt.topic}</Badge> &nbsp;
                         <Badge bg="warning" className="review-badge">{(attempt.difficulty || 'medium').charAt(0).toUpperCase() + (attempt.difficulty || 'medium').slice(1)}</Badge> &nbsp;
                        <Badge bg="success" className="review-badge">Score: {attempt.score}/{attempt.total}</Badge>
                      </h6>
                    </div>
                    <div>
                      <Button variant="outline-primary" size="sm" onClick={() => getBatchAIExplanations(attempt)}>
                        🤖 Explain All Wrong
                      </Button>
                    </div>
                  </div>

                  <Table bordered responsive hover className="review-table">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Question</th>
                        <th>Your Answer</th>
                        <th>Correct Answer</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {attempt.responses.map((res, idx) => (
                        <tr key={idx}>
                          <td className="text-center">{idx + 1}</td>
                          <td>{res.question}</td>
                          <td className="text-primary">{res.selectedOption}</td>
                          <td className="text-success">{res.correctAnswer}</td>
                          <td className="text-center">
                            <Badge bg={res.isCorrect ? 'success' : 'danger'} className="review-badge">
                              {res.isCorrect ? 'Correct' : 'Wrong'}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </Card>
              ))
            )}
          </div>
        </Card>

        {/* AI Explanation Modal */}
        <Modal show={showModal} onHide={() => setShowModal(false)} centered size="lg">
          <Modal.Header closeButton className="bg-primary text-white">
            <Modal.Title>
              🤖 AI Tutor Explanation
            </Modal.Title>
          </Modal.Header>
          <Modal.Body className="p-4">
            {aiLoading && (
              <div className="text-center py-3">
                <Spinner animation="border" variant="primary" />
                <p className="mt-2 text-muted" style={{ fontSize: '0.9rem' }}>Preparing AI explanation...</p>
              </div>
            )}
            <div className="ai-explanation">
              <div className="explanation-header mb-3">
                <h6 className="text-primary mb-2">📚 Understanding Your Mistake</h6>
                <div className="alert alert-info">
                  <strong>Question:</strong> {aiExplanation.includes('Question:') ? '' : 'Review the explanation below to understand where you went wrong and how to approach similar problems.'}
                </div>
              </div>
              <div className="explanation-content">
                {aiExplanation ? (
                  aiExplanation.includes('Question:') ? (
                    <pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit', fontSize: '0.95rem', lineHeight: '1.6' }}>{aiExplanation}</pre>
                  ) : (
                    <div style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit', fontSize: '0.95rem', lineHeight: '1.6' }}>{aiExplanation}</div>
                  )
                ) : (
                  <div className="text-muted" style={{ fontSize: '0.95rem' }}>No explanation yet.</div>
                )}
              </div>
            </div>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowModal(false)}>
              Close
            </Button>
            <Button variant="primary" onClick={async () => {
              try {
                await navigator.clipboard.writeText(aiExplanation);
                toast.success('📋 Explanation copied to clipboard!');
              } catch (err) {
                toast.error('❌ Failed to copy explanation');
              }
            }}>
              📋 Copy Explanation
            </Button>
          </Modal.Footer>
        </Modal>
      </Container>
    </div>
  );
}

export default Review;

