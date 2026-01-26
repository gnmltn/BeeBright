import { useState } from 'react';
import { Link } from 'react-router-dom';
import logo from '../assets/beebrightlogo.jpg';
import klase from '../assets/class.avif'

function LandingPage() {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    contactNumber: '',
    level: '',
    message: ''
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    
    // Simulate form submission
    setTimeout(() => {
      setSubmitting(false);
      setSubmitSuccess(true);
      setFormData({
        name: '',
        email: '',
        contactNumber: '',
        level: '',
        message: ''
      });
      
      setTimeout(() => setSubmitSuccess(false), 5000);
    }, 1500);
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-amber-50 to-white">
      {/* Navigation */}
      <nav className="bg-gradient-to-r from-amber-100 to-yellow-50 shadow-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            {/* Logo */}
            <Link to="/" className="flex items-center space-x-3">
            {/* Circular Logo */}
            <div className="h-10 w-10 rounded-full overflow-hidden border border-amber-400 shadow-sm">
                <img
                src={logo}
                alt="BeeBright Logo"
                className="h-full w-full object-cover"
                />
            </div>

            {/* Brand Name */}
            <span className="text-lg font-bold text-amber-500 tracking-wide">
                BeeBright
            </span>
            </Link>


            {/* Navigation Links */}
            <div className="hidden md:flex items-center space-x-8">
              <a href="#features" className="text-gray-700 hover:text-amber-600 font-medium transition-colors">
                Features
              </a>
              <a href="#about" className="text-gray-700 hover:text-amber-600 font-medium transition-colors">
                About
              </a>
              <a href="#contact" className="text-gray-700 hover:text-amber-600 font-medium transition-colors">
                Contact
              </a>
              <Link 
                to="/login" 
                className="bg-amber-500 hover:bg-amber-600 text-white px-6 py-2 rounded-full font-semibold transition-all duration-200 shadow-md hover:shadow-lg"
              >
                Log In
              </Link>
            </div>

            {/* Mobile menu button */}
            <div className="md:hidden">
              <Link 
                to="/login" 
                className="bg-amber-500 hover:bg-amber-600 text-white px-4 py-2 rounded-full font-semibold text-sm"
              >
                Log In
              </Link>
            </div>
          </div>
        </div>
      </nav>

    {/* Hero Section */}
    <section className="bg-[#FFF4DD] py-20 px-4">
    <div className="max-w-7xl mx-auto grid lg:grid-cols-2 gap-16 items-center">

        {/* LEFT CONTENT */}
        <div>
        <h1 className="font-bold leading-tight">
            <span className="block text-5xl md:text-6xl text-black font-[Comic_Sans_MS,cursive]">
            Learn Smarter,
            </span>
            <span className="block text-5xl md:text-6xl text-orange-400 font-[Comic_Sans_MS,cursive]">
            Shine Brighter
            </span>
        </h1>

        <p className="mt-6 text-gray-700 max-w-md text-sm leading-relaxed">
            Join our buzzing community of learners! Track your progress,
            connect with amazing tutors, and achieve your academic goals
            with fun and ease.
        </p>

        {/* CTA */}
        <div className="mt-8">
            <Link
            to="/register"
            className="inline-block bg-orange-400 hover:bg-orange-500 text-white font-semibold px-6 py-3 rounded-full shadow-md transition"
            >
            I'm a Student
            </Link>

            <p className="mt-3 text-xs text-gray-600 max-w-sm">
            ⚠️ New students: Click "I'm a Student" to enroll.
            You'll receive login credentials after approval.
            </p>
        </div>
        </div>

        {/* RIGHT IMAGE */}
        <div className="flex justify-center">
        <div className="w-[320px] h-[320px] rounded-full bg-[#FFF8C9] flex items-center justify-center">
            <img
            src={klase}
            alt="Class Illustration"
            className="w-[280px] h-[280px] rounded-full object-contain"
            />
        </div>
        </div>

    </div>
    </section>


      {/* How To Get Started Section */}
      <section className="py-16 px-4 bg-white">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-4xl font-bold text-gray-900 font-display mb-2">
              How To Get Started
            </h2>
            <p className="text-gray-600">Simple steps to join BeeBright</p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {/* Step 1 */}
            <div className="bg-gradient-to-br from-amber-50 to-white rounded-2xl p-8 text-center shadow-lg hover:shadow-xl transition-shadow duration-200">
              <div className="inline-flex items-center justify-center w-20 h-20 bg-white rounded-2xl shadow-md mb-6">
                <span className="text-4xl">📋</span>
              </div>
              <div className="inline-flex items-center justify-center w-10 h-10 bg-amber-500 text-white rounded-full font-bold text-xl mb-4">
                1
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-3">Enroll</h3>
              <p className="text-gray-600">
                Click 'New Student' and fill out the enrollment form with your basic information
              </p>
            </div>

            {/* Step 2 */}
            <div className="bg-gradient-to-br from-green-50 to-white rounded-2xl p-8 text-center shadow-lg hover:shadow-xl transition-shadow duration-200">
              <div className="inline-flex items-center justify-center w-20 h-20 bg-white rounded-2xl shadow-md mb-6">
                <span className="text-4xl">✅</span>
              </div>
              <div className="inline-flex items-center justify-center w-10 h-10 bg-green-500 text-white rounded-full font-bold text-xl mb-4">
                2
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-3">Get Approved</h3>
              <p className="text-gray-600">
                Our team verifies your application and sends confirmation (1-3 days)
              </p>
            </div>

            {/* Step 3 */}
            <div className="bg-gradient-to-br from-blue-50 to-white rounded-2xl p-8 text-center shadow-lg hover:shadow-xl transition-shadow duration-200">
              <div className="inline-flex items-center justify-center w-20 h-20 bg-white rounded-2xl shadow-md mb-6">
                <span className="text-4xl">🚀</span>
              </div>
              <div className="inline-flex items-center justify-center w-10 h-10 bg-blue-500 text-white rounded-full font-bold text-xl mb-4">
                3
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-3">Start Learning!</h3>
              <p className="text-gray-600">
                Access your free materials, live classes, and connect with your tutor
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Why Students Love BeeBright */}
      <section id="features" className="py-16 px-4 bg-gradient-to-b from-white to-amber-50">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-4xl font-bold text-gray-900 font-display mb-2">
              Why Students Love BeeBright
            </h2>
            <p className="text-gray-600">Everything you need to succeed, all in one place</p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* Feature 1 */}
            <div className="bg-white rounded-xl p-6 shadow-md hover:shadow-lg transition-shadow duration-200">
              <div className="inline-flex items-center justify-center w-16 h-16 bg-red-100 rounded-xl mb-4">
                <span className="text-3xl">📅</span>
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-2">Easy Scheduling</h3>
              <p className="text-gray-600">
                Plan all your classes at a glance with our intuitive calendar
              </p>
            </div>

            {/* Feature 2 */}
            <div className="bg-white rounded-xl p-6 shadow-md hover:shadow-lg transition-shadow duration-200">
              <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-100 rounded-xl mb-4">
                <span className="text-3xl">📊</span>
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-2">Track Progress</h3>
              <p className="text-gray-600">
                Monitor your grade with detailed analytics and performance tracking
              </p>
            </div>

            {/* Feature 3 */}
            <div className="bg-white rounded-xl p-6 shadow-md hover:shadow-lg transition-shadow duration-200">
              <div className="inline-flex items-center justify-center w-16 h-16 bg-purple-100 rounded-xl mb-4">
                <span className="text-3xl">🎯</span>
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-2">Set Goals</h3>
              <p className="text-gray-600">
                Create learning goals and celebrate your achievements along the way
              </p>
            </div>

            {/* Feature 4 */}
            <div className="bg-white rounded-xl p-6 shadow-md hover:shadow-lg transition-shadow duration-200">
              <div className="inline-flex items-center justify-center w-16 h-16 bg-pink-100 rounded-xl mb-4">
                <span className="text-3xl">💬</span>
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-2">Stay Connected</h3>
              <p className="text-gray-600">
                Chat with tutors and get help whenever you need it
              </p>
            </div>

            {/* Feature 5 */}
            <div className="bg-white rounded-xl p-6 shadow-md hover:shadow-lg transition-shadow duration-200">
              <div className="inline-flex items-center justify-center w-16 h-16 bg-yellow-100 rounded-xl mb-4">
                <span className="text-3xl">🏆</span>
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-2">Earn Rewards</h3>
              <p className="text-gray-600">
                Get achievements as you learn and grow!
              </p>
            </div>

            {/* Feature 6 */}
            <div className="bg-white rounded-xl p-6 shadow-md hover:shadow-lg transition-shadow duration-200">
              <div className="inline-flex items-center justify-center w-16 h-16 bg-green-100 rounded-xl mb-4">
                <span className="text-3xl">📚</span>
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-2">Learning Resources</h3>
              <p className="text-gray-600">
                Access study materials, videos, and practice tests anytime
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* About BeeBright */}
      <section id="about" className="py-16 px-4 bg-white">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-4xl font-bold text-gray-900 font-display mb-2">
              About BeeBright
            </h2>
            <p className="text-gray-600">Your partner in academic excellence</p>
          </div>

          <div className="grid lg:grid-cols-2 gap-12 items-center">
            {/* Left Stats */}
            <div className="space-y-6">
              <div className="bg-gradient-to-br from-amber-50 to-yellow-50 rounded-2xl p-8 shadow-lg">
                <div className="flex items-center justify-center mb-6">
                  <div className="w-20 h-20 bg-white rounded-2xl shadow-md flex items-center justify-center">
                    <span className="text-4xl">💻</span>
                  </div>
                </div>
                <div className="text-center space-y-4">
                  <div>
                    <div className="text-4xl font-bold text-amber-600 mb-1">2+</div>
                    <div className="text-gray-600 font-medium">Years Experience</div>
                  </div>
                  <div>
                    <div className="text-4xl font-bold text-purple-600 mb-1">15+</div>
                    <div className="text-gray-600 font-medium">Expert Tutors</div>
                  </div>
                  <div>
                    <div className="text-4xl font-bold text-green-600 mb-1">95%</div>
                    <div className="text-gray-600 font-medium">Success Rate</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Content */}
            <div className="bg-amber-50 rounded-2xl p-8 shadow-lg">
              <h3 className="text-2xl font-bold text-gray-900 mb-4">Our Mission</h3>
              <p className="text-gray-700 leading-relaxed mb-4">
                At BeeBright Tutorial Center, we believe every student has the potential to shine. Our mission is to provide personalized, engaging learning that makes education enjoyable and effective.
              </p>
              <p className="text-gray-700 leading-relaxed">
                Like bees working together in a hive, we create a supportive learning community where students, tutors, and parents collaborate to achieve academic excellence.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="py-16 px-4 bg-gradient-to-b from-white to-amber-50">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-4xl font-bold text-gray-900 font-display">
              What Parents Say
            </h2>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {/* Testimonial 1 */}
            <div className="bg-amber-50 rounded-2xl p-6 shadow-lg">
              <div className="mb-4">
                <div className="flex text-amber-400 mb-2">
                  {'★★★★★'.split('').map((star, i) => (
                    <span key={i} className="text-xl">{star}</span>
                  ))}
                </div>
                <p className="text-gray-700 italic mb-4">
                  "My daughter's grades improved significantly within just a few months. The tutors are very patient and caring!"
                </p>
              </div>
              <div>
                <p className="font-bold text-gray-900">G. Mrs. Nadal</p>
                <p className="text-sm text-gray-600">Parent of Grade 6 Student</p>
              </div>
            </div>

            {/* Testimonial 2 */}
            <div className="bg-amber-50 rounded-2xl p-6 shadow-lg">
              <div className="mb-4">
                <div className="flex text-amber-400 mb-2">
                  {'★★★★★'.split('').map((star, i) => (
                    <span key={i} className="text-xl">{star}</span>
                  ))}
                </div>
                <p className="text-gray-700 italic mb-4">
                  "The online platform is easy to use, and I can track my son's progress anytime. Highly recommend!"
                </p>
              </div>
              <div>
                <p className="font-bold text-gray-900">Mr. Reyes</p>
                <p className="text-sm text-gray-600">Parent of Grade 9 Student</p>
              </div>
            </div>

            {/* Testimonial 3 */}
            <div className="bg-amber-50 rounded-2xl p-6 shadow-lg">
              <div className="mb-4">
                <div className="flex text-amber-400 mb-2">
                  {'★★★★★'.split('').map((star, i) => (
                    <span key={i} className="text-xl">{star}</span>
                  ))}
                </div>
                <p className="text-gray-700 italic mb-4">
                  "Best decision we made! Our child now has confidence in studying and actually enjoys learning."
                </p>
              </div>
              <div>
                <p className="font-bold text-gray-900">G. Mrs. Cruz</p>
                <p className="text-sm text-gray-600">Parent of Grade 3 Student</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section id="contact" className="py-16 px-4 bg-white">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-4xl font-bold text-gray-900 font-display mb-2">
              Get in Touch
            </h2>
            <p className="text-gray-600">We'd love to hear from you</p>
          </div>

          <div className="grid lg:grid-cols-2 gap-12">
            {/* Contact Info */}
            <div className="space-y-6">
              <h3 className="text-2xl font-bold text-gray-900 mb-6">Contact Information</h3>
              
              <div className="space-y-4">
                <div className="flex items-start space-x-4 bg-amber-50 rounded-xl p-4">
                  <div className="flex-shrink-0 w-10 h-10 bg-amber-500 rounded-lg flex items-center justify-center">
                    <span className="text-xl">📍</span>
                  </div>
                  <div>
                    <p className="font-semibold text-gray-900">Address</p>
                    <p className="text-gray-600">Room A, 2nd Floor, Teo-Tinay Building
                    Tapuac, Dagupan City, Philippines</p>
                  </div>
                </div>

                <div className="flex items-start space-x-4 bg-amber-50 rounded-xl p-4">
                  <div className="flex-shrink-0 w-10 h-10 bg-amber-500 rounded-lg flex items-center justify-center">
                    <span className="text-xl">📧</span>
                  </div>
                  <div>
                    <p className="font-semibold text-gray-900">Email</p>
                    <p className="text-gray-600">beebright@gmail.com</p>
                  </div>
                </div>

                <div className="flex items-start space-x-4 bg-amber-50 rounded-xl p-4">
                  <div className="flex-shrink-0 w-10 h-10 bg-amber-500 rounded-lg flex items-center justify-center">
                    <span className="text-xl">📱</span>
                  </div>
                  <div>
                    <p className="font-semibold text-gray-900">SMS</p>
                    <p className="text-gray-600">09123456789</p>
                  </div>
                </div>

                <div className="flex items-start space-x-4 bg-amber-50 rounded-xl p-4">
                  <div className="flex-shrink-0 w-10 h-10 bg-amber-500 rounded-lg flex items-center justify-center">
                    <span className="text-xl">💬</span>
                  </div>
                  <div>
                    <p className="font-semibold text-gray-900">Facebook</p>
                    <p className="text-gray-600">@BeeBright Tutorial Center</p>
                  </div>
                </div>
              </div>

              <div className="bg-gradient-to-r from-amber-500 to-yellow-500 rounded-2xl p-6 text-white mt-6">
                <h4 className="text-xl font-bold mb-2">Follow us on social media!</h4>
                <p className="mb-4">Stay updated with our latest news and events</p>
                <div className="flex space-x-3">
                  <div className="w-10 h-10 bg-white/20 backdrop-blur-sm rounded-lg flex items-center justify-center cursor-pointer hover:bg-white/30 transition-colors">
                    <span className="text-xl">f</span>
                  </div>
                  <div className="w-10 h-10 bg-white/20 backdrop-blur-sm rounded-lg flex items-center justify-center cursor-pointer hover:bg-white/30 transition-colors">
                    <span className="text-xl">📘</span>
                  </div>
                  <div className="w-10 h-10 bg-white/20 backdrop-blur-sm rounded-lg flex items-center justify-center cursor-pointer hover:bg-white/30 transition-colors">
                    <span className="text-xl">📧</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Contact Form */}
            <div className="bg-gradient-to-br from-amber-50 to-yellow-50 rounded-2xl p-8 shadow-xl">
              <h3 className="text-2xl font-bold text-gray-900 mb-2">Send us a Message 📨</h3>
              <p className="text-gray-600 mb-6">We reply ASAP</p>

              {submitSuccess && (
                <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded-lg mb-4">
                  <p className="font-semibold">Message sent successfully!</p>
                  <p className="text-sm">We'll get back to you soon.</p>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Your Name
                  </label>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    required
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                    placeholder="Juan Dela Cruz"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Email Address
                  </label>
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    required
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                    placeholder="you@example.com"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Contact Number
                  </label>
                  <input
                    type="tel"
                    name="contactNumber"
                    value={formData.contactNumber}
                    onChange={handleChange}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                    placeholder="+63 XXX XXX XXXX"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Level
                  </label>
                  <select
                    name="level"
                    value={formData.level}
                    onChange={handleChange}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                  >
                    <option value="">Select level...</option>
                    <option value="elementary">Elementary</option>
                    <option value="junior-high">Junior High School</option>
                    <option value="senior-high">Senior High School</option>
                    <option value="college">College</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Message
                  </label>
                  <textarea
                    name="message"
                    value={formData.message}
                    onChange={handleChange}
                    rows="4"
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent resize-none"
                    placeholder="Tell us how we can help you..."
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-600 hover:to-yellow-600 text-white font-bold py-4 rounded-lg transition-all duration-200 shadow-lg hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {submitting ? (
                    <span className="flex items-center justify-center">
                      <span className="animate-spin mr-2">⏳</span>
                      Sending...
                    </span>
                  ) : (
                    <>Send Message ✉️</>
                  )}
                </button>
              </form>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-16 px-4 bg-gradient-to-r from-amber-500 to-yellow-500">
        <div className="max-w-4xl mx-auto text-center text-white">
          <h2 className="text-4xl font-bold mb-4 font-display">
            Ready to Start Your Learning Journey?
          </h2>
          <p className="text-xl mb-8 text-amber-50">
            Join hundreds of students already learning with BeeBright!
          </p>
          <Link
            to="/register"
            className="inline-block bg-white text-amber-600 px-10 py-4 rounded-full font-bold text-lg hover:bg-amber-50 transition-all duration-200 shadow-xl hover:shadow-2xl"
          >
            Enroll Now
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-gray-900 text-white py-12 px-4">
        <div className="max-w-7xl mx-auto">
          <div className="grid md:grid-cols-4 gap-8 mb-8">
            {/* Logo & Description */}
            <div className="md:col-span-1">
              <div className="flex items-center space-x-2 mb-4">
                <div className="h-10 w-10 bg-gradient-to-br from-amber-400 to-yellow-500 rounded-xl flex items-center justify-center">
                  <span className="text-xl">🐝</span>
                </div>
                <span className="text-xl font-bold font-display">BeeBright</span>
              </div>
              <p className="text-gray-400 text-sm">
                Empowering students to learn smarter and shine brighter through personalized education.
              </p>
            </div>

            {/* Quick Links */}
            <div>
              <h3 className="font-bold text-lg mb-4">Quick Links</h3>
              <ul className="space-y-2 text-gray-400 text-sm">
                <li><a href="#features" className="hover:text-amber-400 transition-colors">Features</a></li>
                <li><a href="#about" className="hover:text-amber-400 transition-colors">About Us</a></li>
                <li><Link to="/register" className="hover:text-amber-400 transition-colors">Enroll Now</Link></li>
                <li><a href="#contact" className="hover:text-amber-400 transition-colors">Contact</a></li>
              </ul>
            </div>

            {/* Services */}
            <div>
              <h3 className="font-bold text-lg mb-4">Services</h3>
              <ul className="space-y-2 text-gray-400 text-sm">
                <li><span className="hover:text-amber-400 transition-colors cursor-pointer">Tutoring</span></li>
                <li><span className="hover:text-amber-400 transition-colors cursor-pointer">Online Classes</span></li>
                <li><span className="hover:text-amber-400 transition-colors cursor-pointer">Study Materials</span></li>
                <li><span className="hover:text-amber-400 transition-colors cursor-pointer">Progress Tracking</span></li>
              </ul>
            </div>

            {/* Connect With Us */}
            <div>
              <h3 className="font-bold text-lg mb-4">Connect with us</h3>
              <div className="space-y-2 text-gray-400 text-sm mb-4">
                <p>📧 beebright@gmail.com</p>
                <p>📱 0 912 345 6789</p>
              </div>
              <div className="flex space-x-3">
                <div className="w-8 h-8 bg-gray-800 hover:bg-amber-500 rounded-lg flex items-center justify-center cursor-pointer transition-colors">
                  <span className="text-sm">f</span>
                </div>
                <div className="w-8 h-8 bg-gray-800 hover:bg-amber-500 rounded-lg flex items-center justify-center cursor-pointer transition-colors">
                  <span className="text-sm">📘</span>
                </div>
                <div className="w-8 h-8 bg-gray-800 hover:bg-amber-500 rounded-lg flex items-center justify-center cursor-pointer transition-colors">
                  <span className="text-sm">✉️</span>
                </div>
              </div>
            </div>
          </div>

          <div className="border-t border-gray-800 pt-8 text-center text-gray-400 text-sm">
            <p>&copy; 2026 BeeBright Tutorial Center. All rights reserved.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default LandingPage;