import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getTopics, getAptiQuestions } from '../requests';
import './Practice.css';

function Practice() {
  const navigate = useNavigate();
  const [topics, setTopics] = useState([]);
  const [selectedTopic, setSelectedTopic] = useState('');
  const [selectedDifficulty, setSelectedDifficulty] = useState('medium');
  const [numQuestions, setNumQuestions] = useState(10);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Organize topics by category for better UX
  const topicCategories = {
    'Basic Math': ['Age', 'Calendar', 'SimpleInterest'],
    'Advanced Math': ['MixtureAndAlligation', 'PermutationAndCombination', 'PipesAndCistern'],
    'Business Math': ['ProfitAndLoss'],
    'Physics': ['SpeedTimeDistance'],
    'Mixed': ['Random']
  };

  const difficultyLevels = [
    { value: 'easy', label: 'Easy', description: 'Basic concepts, simple calculations' },
    { value: 'medium', label: 'Medium', description: 'Standard problems, moderate complexity' },
    { value: 'hard', label: 'Hard', description: 'Advanced concepts, complex scenarios' }
  ];

  useEffect(() => {
    getTopics()
      .then((data) => setTopics(data))
      .catch((err) => {
        console.error("❌ Error loading topics:", err);
        setError("Failed to load topics");
      });
  }, []);

  const handleStart = async () => {
    if (!selectedTopic) {
      setError("Please select a topic");
      return;
    }

    setError('');
    setLoading(true);

    try {
      const requests = Array.from({ length: numQuestions }, () =>
        getAptiQuestions(selectedTopic, selectedDifficulty)
      );

      const results = await Promise.all(requests);
      const allQuestions = results.flat();

      navigate('/quiz', {
        state: {
          questions: allQuestions,
          topic: selectedTopic,
          difficulty: selectedDifficulty
        }
      });
    } catch (err) {
      console.error("❌ API Error:", err);
      setError("Failed to fetch questions. Try again.");
    } finally {
      setLoading(false);
    }
  };

  const getTopicDisplayName = (topic) => {
    return topic.replace(/([A-Z])/g, ' $1').trim();
  };

  return (
    <div className="practice-bg">
      <div className="practice-card">
        <h3 className="text-center">Aptitude Practice</h3>
        <p className="text-muted text-center small mb-4">
          "Small steps every day lead to big results."
        </p>

        {error && <div className="error-msg">{error}</div>}

        {/* Topic Selection */}
        <div className="form-group">
          <label>Choose Topic</label>
          <select
            value={selectedTopic}
            onChange={(e) => setSelectedTopic(e.target.value)}
            className="form-select"
          >
            <option value="">Select Topic</option>
            {Object.entries(topicCategories).map(([category, categoryTopics]) => (
              <optgroup key={category} label={category}>
                {categoryTopics.map((topic) => (
                  <option key={topic} value={topic}>
                    {getTopicDisplayName(topic)}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>

        {/* Difficulty Selection */}
        <div className="form-group">
          <label>Choose Difficulty Level</label>
          <div className="difficulty-options">
            {difficultyLevels.map((level) => (
              <div
                key={level.value}
                className={`difficulty-option ${selectedDifficulty === level.value ? 'selected' : ''}`}
                onClick={() => setSelectedDifficulty(level.value)}
              >
                <div className="difficulty-header">
                  <span className="difficulty-label">{level.label}</span>
                  {selectedDifficulty === level.value && (
                    <span className="difficulty-check">✓</span>
                  )}
                </div>
                <span className="difficulty-description">{level.description}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Number of Questions */}
        <div className="form-group">
          <label>Number of Questions</label>
          <select
            value={numQuestions}
            onChange={(e) => setNumQuestions(Number(e.target.value))}
            className="form-select"
          >
            {[5, 10, 15, 20].map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </div>

        <button
          className="start-btn"
          onClick={handleStart}
          disabled={loading || !selectedTopic}
        >
          {loading ? 'Loading...' : 'Start Practice'}
        </button>
      </div>
    </div>
  );
}

export default Practice;
